# LarpCeption Launcher

Un lanceur pour **LarpCeption** : il vérifie les composants de ton PC, installe
la bonne version de LarpCeption pour ton processeur, règle les options de jeu
et lance le jeu.

## Ce qu'il fait

- **Installe la bonne version.** LarpCeption publie deux builds : `avx2`
  (Intel Haswell+ et AMD Zen 1+) et `znver4` (AMD Ryzen 7000+ avec AVX-512).
  Le lanceur lit ton processeur et télécharge celui qui lui correspond, depuis
  le dépôt GitHub du projet, en vérifiant son SHA-256.
- **N'écrase jamais tes sauvegardes.** L'installation va dans un dossier à part
  et ne touche jamais `data\` ni `cache\`.
- **Vérifie ton PC** (page PC Setup) : fichier d'échange, carte graphique,
  version du pilote, préférence GPU, planification GPU matérielle, mémoire,
  profil de cache de shaders NVIDIA, préréglage, shaders, fichiers du jeu.
- **Règle le jeu** : les 22 réglages que LarpCeption propose, la résolution,
  l'upscaler, la génération d'images, le profil console, et le dossier du jeu.
- **Propose des optimisations** (Settings → Graphics) : lit la carte, la VRAM et
  les cœurs logiques, puis liste uniquement les réglages qui changeraient
  vraiment quelque chose, avec la valeur actuelle et la valeur conseillée. Une
  ligne s'applique seule, ou tout d'un coup ; quand tout est déjà bon, la carte
  affiche « Tuned ».
- **Installe les composants** à côté du jeu : DLSS, Streamline, FSR, XeSS,
  Direct3D 12, MFG-Unlocker, SDL3, chacun vérifié par son SHA-256.

## Lancer

`larp-launcher.exe`, à côté de son dossier `shaders\`. Au premier démarrage il
cherche le jeu et LarpCeption ; s'il ne trouve rien, il propose d'installer
LarpCeption.

## Compiler

Il faut Node, Rust (toolchain MSVC) et les outils de build Visual Studio 2022.

```
cd launcher
npm install
npm run build
cd src-tauri
cargo build --release
```

L'exécutable est `launcher\src-tauri\target\release\larp-launcher.exe`. Il doit
rester à côté du dossier `shaders\` (la liste des shaders attendus).

## Tests

```
cd launcher/src-tauri
cargo test --release
```

32 tests : choix du build selon le processeur, lecture du SHA-256 publié,
chemins d'extraction (rien hors du paquet, jamais `data\` ni `cache\`), réglages,
profil NVIDIA, PC Setup.

## Crédits et licence

Ce lanceur est une version adaptée du lanceur de **VODKA** par **skuza**
(<https://github.com/skuza-oss/vodka>), lui-même construit avec Tauri.
Licence **GPL-3.0-or-later**, voir [LICENSE](LICENSE).

Ce qui a changé par rapport à l'original :

- **le nom, les chemins et les messages** désignent LarpCeption (`bin\larp.exe`) ;
- **la mise à jour automatique** de VODKA est remplacée par l'installation du
  build de LarpCeption qui correspond au processeur, vérifiée par le SHA-256
  que GitHub publie ;
- **les réglages** proposés sont ceux de LarpCeption (`crates/larp-game/src/settings.rs`
  du dépôt LarpCeption) et non ceux de VODKA ;
- **les commandes** envoyées au jeu sont celles de LarpCeption
  (`nv-profile --mb`, `translate --pipelines`, `run`) ;
- **le profil NVIDIA** est lu dans la sortie de `nv-profile` et appliqué avec
  `--mb 2048` (LarpCeption ne renvoie pas de code d'erreur quand le profil
  manque) ;
- **les liens** de la barre latérale pointent vers le dépôt de LarpCeption.

Les options de VODKA que LarpCeption ne connaît pas (effets d'écran, DLSS INT8,
`LARP_MIP_BIAS`, `LARP_OWNED`, `LARP_ASYNC_COMPUTE`, `LARP_GAME_LANGUAGE`,
`LARP_HIDE_PIPELINE_BANNER`, `LARP_DS_TRIGGER_STRENGTH`) ne sont pas proposées.

LarpCeption (<https://github.com/codyrainy-bit/LarpCeption>) est un fork de
`larp`, lui-même dérivé de VIctory par Marvisak. Licence GPL-3.0-or-later.
