# Avatar Lab: client-facing names (4 Dec 2026)

Names shown in the staging Lab's pickers. Source of truth: `customAvatars/lab-staging/site/data/labels.js`, built by `names-review/make_labels.py` (edit the tables there and run it; then `make_names_md.py` rewrites this list). **Internal ids are unchanged everywhere** (recipes, export, master sheet, scripts): only the display changes. Contact sheets used for naming: `names-review/*.jpg`.

## Rules
- Presets (Elie, 4 Dec): grouped by clothes, **Healthcare** (scrubs / white coat), **Business** (shirt, suit), **Everyday clothes** (the rest); no age groups since any preset can take any age. Name = "Woman 013 · <hair colour> <hairstyle>" + " · <outfit>" outside Healthcare; the number is the library number (Female013_Scrub). Hair colour = what the Lab shows at start: its starting colour where it sets one (older avatars), otherwise the avatar's real hair colour (checked on renders and, for the red tones, on the hair texture: the master sheet's haircol is wrong for 19 avatars). The Presets tab also shows the full library id.
- Faces and brows: **letter + short hint** (Elie: letters where a descriptive name isn't obvious). Face shapes differ by only 3–8 mm; hints come from measuring each head against the average of its sex. Brow hints from bald-head renders.
- Hairstyles, beards, glasses: descriptive names from renders.
- Hairstyles with the **same mesh** (checked vertex for vertex; only the colour differs, and colour is its own setting) are listed once; the copies are hidden but still load (old recipes). An avatar's own hairstyle is not listed again under its twin.
- Hair colour swatches: **Auburn** #75343a (Female015's hair, added 4 Dec); **Copper** #97441c (Female017/027's hair, formerly labelled Auburn).


## Faces
| Id | Name |
|---|---|
| Female005 | Face A · balanced |
| Female009 | Face B · short chin |
| Female025 | Face C · strong features |
| Female022 | Face D · long face |
| Female016 | Face E · wide cheekbones |
| Female008 | Face F · small nose |
| Male015 | Face A · balanced |
| Male008 | Face B · strong jaw |
| Male005 | Face C · narrow jaw |
| Male007 | Face D · small nose |
| Male010 | Face E · lean cheeks |
| Male018 | Face F · long face |

## Brows
| Id | Name |
|---|---|
| Female001 | Brows A · high arch |
| Female005 | Brows B · thin arch |
| Female009 | Brows C · full, feathered |
| Female012 | Brows D · thick, straight |
| Female013 | Brows E · long, thin |
| Female014 | Brows F · thick, angled tail |
| Female016 | Brows G · bold, angled |
| Female017 | Brows H · faint |
| Female019 | Brows I · rounded |
| Female020 | Brows J · thin, straight |
| Female023 | Brows K · peaked |
| Female028 | Brows L · soft, straight |
| Male001 | Brows A · straight |
| Male003 | Brows B · thin, straight |
| Male005 | Brows C · bushy, arched |
| Male006 | Brows D · bushy |
| Male007 | Brows E · thick, flat |
| Male012 | Brows F · thick, soft arch |
| Male013 | Brows G · short, feathered |
| Male014 | Brows H · bold, straight |
| Male018 | Brows I · feathered |
| Male020 | Brows J · angled |
| Male022 | Brows K · soft, straight |

## Hairstyles
| Id | Name | Note |
|---|---|---|
| Female001 | Side-swept pixie |  |
| Female002 | Long curls |  |
| Female003 | Pixie, long fringe |  |
| Female004 | Braided updo |  |
| Female005 | Pulled-back bun | same mesh as Female018, Female028 |
| Female006 | Long, side part |  |
| Female007 | High bun, loose strands | hidden, same mesh as Female014 |
| Female008 | Bob with fringe | same mesh as Female010, Female024 |
| Female009 | Short crop |  |
| Female010 | Bob with fringe | hidden, same mesh as Female008 |
| Female011 | Long, shaved side |  |
| Female012 | Crown braids |  |
| Female013 | Twin buns | same mesh as Female020 |
| Female014 | High bun, loose strands | same mesh as Female007 |
| Female015 | Short pixie |  |
| Female016 | Sleek high bun |  |
| Female017 | Long layers |  |
| Female018 | Pulled-back bun | hidden, same mesh as Female005 |
| Female019 | Long straight |  |
| Female020 | Twin buns | hidden, same mesh as Female013 |
| Female021 | Layered, side-swept |  |
| Female022 | Short afro |  |
| Female023 | Long bob |  |
| Female024 | Bob with fringe | hidden, same mesh as Female008 |
| Female025 | Afro |  |
| Female026 | Voluminous waves |  |
| Female027 | Long wavy |  |
| Female028 | Pulled-back bun | hidden, same mesh as Female005 |
| Female029 | High ponytail |  |
| Male001 | Tousled |  |
| Male002 | Curly | same mesh as Male004, Male009 |
| Male003 | Long side fringe |  |
| Male004 | Curly | hidden, same mesh as Male002 |
| Male005 | Short quiff |  |
| Male006 | Short crop, high hairline | same mesh as Male011, Male013, Male020 |
| Male007 | Balding |  |
| Male008 | Short side part |  |
| Male009 | Curly | hidden, same mesh as Male002 |
| Male010 | Slicked undercut |  |
| Male011 | Short crop | hidden, same mesh as Male006, Male013 |
| Male012 | Messy fringe |  |
| Male013 | Short crop | same mesh as Male006, Male011, Male020 |
| Male014 | Textured crop |  |
| Male015 | Slicked back |  |
| Male016 | Full top |  |
| Male017 | Side-swept quiff |  |
| Male018 | Close crop, receding |  |
| Male019 | Side part, short sides |  |
| Male020 | Short crop | hidden, same mesh as Male006, Male013 |
| Male021 | Close crop, parted |  |
| Male023 | Shaved head |  |
| Male022 | Short classic | same mesh as Male024 |
| Male024 | Short classic | hidden, same mesh as Male022 |

## Beards
| Id | Name |
|---|---|
| Male002 | Stubble |
| Male005 | Light stubble |
| Male006 | Full beard |
| Male007 | Jawline shadow |
| Male008 | Bushy beard |
| Male010 | Boxed beard |
| Male011 | Short beard |
| Male012 | Moustache |
| Male015 | Light goatee |
| Male016 | Chinstrap |
| Male019 | Thin goatee |
| Male020 | Circle beard |
| Male022 | Short full beard |
| Male023 | Trimmed beard |
| Male024 | Pointed beard |

## Glasses
| Id | Name |
|---|---|
| Female004 | Half-rim, black |
| Female005 | Octagonal metal |
| Female008 | Cat-eye, white |
| Female009 | Half-rim, red |
| Female016 | Rectangular, black |
| Female024 | Round, black |
| Female026 | Rimless |
| Male008 | Round wire, gold |
| Male016 | Half-rim, slim |

## Presets
| Group | Library id | Name |
|---|---|---|
| Healthcare | Male013_Scrub | Man 013 · black short crop |
| Healthcare | Male014_Scrub | Man 014 · black textured crop |
| Healthcare | Male015_Scrub | Man 015 · blonde slicked back |
| Healthcare | Male016_Scrub | Man 016 · black full top |
| Healthcare | Female013_Scrub | Woman 013 · blonde twin buns |
| Healthcare | Female014_Scrub | Woman 014 · black high bun, loose strands |
| Healthcare | Female015_Scrub | Woman 015 · auburn short pixie |
| Healthcare | Female016_Scrub | Woman 016 · black sleek high bun |
| Business | Male017_Suit | Man 017 · blonde side-swept quiff · suit |
| Business | Male018_Shirt | Man 018 · black close crop, receding · shirt |
| Business | Male019_Shirt | Man 019 · brown side part, short sides · shirt |
| Business | Male020_Suit | Man 020 · black short crop · suit |
| Business | Male023_Shirt | Man 023 · shaved head · shirt |
| Business | Male024_Shirt | Man 024 · short classic · shirt |
| Business | Female009_Shirt | Woman 009 · dark brown short crop · shirt |
| Business | Female017_Shirt | Woman 017 · copper long layers · shirt |
| Business | Female018_Suit | Woman 018 · brown pulled-back bun · suit |
| Business | Female019_Shirt | Woman 019 · black long straight · shirt |
| Business | Female020_Shirt | Woman 020 · brown twin buns · shirt |
| Business | Female021_Shirt | Woman 021 · brown layered, side-swept · shirt |
| Business | Female022_Shirt | Woman 022 · black short afro · shirt |
| Business | Female023_Shirt | Woman 023 · black long bob · shirt |
| Business | Female024_Shirt | Woman 024 · blonde bob with fringe · shirt |
| Business | Female027_Shirt | Woman 027 · copper long wavy · shirt |
| Business | Female028_Shirt | Woman 028 · dark auburn pulled-back bun · shirt |
| Business | Female029_Shirt | Woman 029 · brown high ponytail · shirt |
| Everyday clothes | Male001_Hoodie | Man 001 · brown tousled · hoodie |
| Everyday clothes | Male002_Hoodie | Man 002 · brown curly · hoodie |
| Everyday clothes | Male003_Hoodie-large | Man 003 · brown long side fringe · hoodie |
| Everyday clothes | Male004_Teddy | Man 004 · chestnut curly · teddy jacket |
| Everyday clothes | Male005_Sweatshirt | Man 005 · light brown short quiff · sweatshirt |
| Everyday clothes | Male006_Pullover | Man 006 · dark brown short crop, high hairline · pullover |
| Everyday clothes | Male007_Pullover-large | Man 007 · dark brown balding · pullover |
| Everyday clothes | Male008_Teddy | Man 008 · black short side part · teddy jacket |
| Everyday clothes | Male009_Tee-shirt | Man 009 · ginger curly · tee-shirt |
| Everyday clothes | Male010_Sweatshirt | Man 010 · black slicked undercut · sweatshirt |
| Everyday clothes | Male011_Tee-shirt | Man 011 · brown short crop · tee-shirt |
| Everyday clothes | Male012_Pullover | Man 012 · black messy fringe · pullover |
| Everyday clothes | Male021_Pullover | Man 021 · tousled · pullover |
| Everyday clothes | Male022_Tee-shirt | Man 022 · black short classic · tee-shirt |
| Everyday clothes | Female001_Coat-puffer | Woman 001 · black side-swept pixie · puffer coat |
| Everyday clothes | Female002_Hoodie | Woman 002 · brown long curls · hoodie |
| Everyday clothes | Female003_Tee-shirt | Woman 003 · black pixie, long fringe · tee-shirt |
| Everyday clothes | Female004_Teddy | Woman 004 · brown braided updo · teddy jacket |
| Everyday clothes | Female005_Pullover | Woman 005 · light brown pulled-back bun · pullover |
| Everyday clothes | Female006_Teddy | Woman 006 · black long, side part · teddy jacket |
| Everyday clothes | Female007_Pullover-large | Woman 007 · darkest brown high bun, loose strands · pullover |
| Everyday clothes | Female008_Pullover | Woman 008 · chestnut bob with fringe · pullover |
| Everyday clothes | Female010_Tee-shirt | Woman 010 · brown bob with fringe · tee-shirt |
| Everyday clothes | Female011_Hoodie | Woman 011 · blonde long, shaved side · hoodie |
| Everyday clothes | Female012_Coat-long | Woman 012 · black crown braids · long coat |
| Everyday clothes | Female025_Tee-shirt | Woman 025 · jet black afro · tee-shirt |
| Everyday clothes | Female026_Tee-shirt | Woman 026 · ash brown voluminous waves · tee-shirt |

## Open
- Male024_Shirt has no master in `rpm_library.json`: not rendered, name has no hair colour.
- Male021's starting hair colour (hat removed, Tousled) not checked: name has no colour.
- Thumbnails (step 3) will carry most of the information for faces and brows; names can be revisited then.
