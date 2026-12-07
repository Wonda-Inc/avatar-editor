// Entry point: starts the Lab, then the editor shell around it (tabs, history, export menu).

import { main } from "./ui.js";
import { initEditor } from "./editor.js";
import { initTiles } from "./tiles.js";

main().finally(() => {
  initEditor();
  initTiles();
});
