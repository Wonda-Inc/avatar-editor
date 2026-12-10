"""Guess a missing size of a garment from a reference outfit that has both sizes for real.
displacement(dst_pos, dst_idx, ref_pos, ref_delta): per-vertex size change for dst, from the reference's change at the
nearest points (inverse-distance weights, k=8), then smoothed over the welded mesh (like the Nurse kit's guessed sizes).
The reference = the T-shirt kit's sources (same trousers and shoes, all sizes real): its top + visible body (arms) give
a size change for the whole upper body."""
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix


def weld_adj(pos, idx):
    key = np.round(pos * 1e5).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True)
    inv = inv.ravel()
    t = inv[idx.reshape(-1, 3)]
    r = np.concatenate([t[:, 0], t[:, 1], t[:, 2], t[:, 1], t[:, 2], t[:, 0]])
    c = np.concatenate([t[:, 1], t[:, 2], t[:, 0], t[:, 0], t[:, 1], t[:, 2]])
    k = inv.max() + 1
    A = coo_matrix((np.ones(len(r)), (r, c)), shape=(k, k)).tocsr()
    A.data[:] = 1
    return inv, A


def displacement(dst_pos, dst_idx, ref_pos, ref_delta, k=8, smooth=12):
    d, i = cKDTree(ref_pos).query(dst_pos, k=k)
    w = 1 / np.maximum(d, 2e-3) ** 2
    w /= w.sum(1, keepdims=True)
    D = (ref_delta[i] * w[..., None]).sum(1)
    inv, A = weld_adj(dst_pos, dst_idx)
    Dw = np.zeros((A.shape[0], 3)); cnt = np.zeros(A.shape[0])
    np.add.at(Dw, inv, D); np.add.at(cnt, inv, 1); Dw /= cnt[:, None]
    deg = np.asarray(A.sum(1)).ravel()
    for _ in range(smooth):
        Dw = 0.5 * Dw + 0.5 * (A @ Dw) / np.maximum(deg, 1)[:, None]
    return Dw[inv]
