# LarpCeption Launcher

[![Fork de LarpCeption](https://img.shields.io/badge/fork-codyrainy--bit%2FLarpCeption-blue)](https://github.com/codyrainy-bit/LarpCeption)
[![Licence GPL-3.0-or-later](https://img.shields.io/badge/licence-GPL--3.0--or--later-green)](LICENSE)
[![Release](https://img.shields.io/github/v/release/kaazyxx/LarpCeption-Launcher?label=release)](https://github.com/kaazyxx/LarpCeption-Launcher/releases/latest)

Un lanceur Windows pour **LarpCeption** : il vérifie les composants du PC,
installe la bonne version de LarpCeption pour le processeur, règle les options
de jeu, propose des optimisations et lance le jeu.

Ce dépôt est un **fork de [codyrainy-bit/LarpCeption](https://github.com/codyrainy-bit/LarpCeption)**.
Le code du jeu reste celui de LarpCeption (`apps/`, `crates/`, `shaders/`) ; ce
fork ajoute uniquement le lanceur, dans [`launcher/`](launcher/).

## Télécharger

Pour Windows x64 :

- [**LARPCEPTION-SETUP.exe**](https://github.com/kaazyxx/LarpCeption-Launcher/releases/latest/download/LARPCEPTION-SETUP.exe) :
  l'installateur, avec les raccourcis et la désinstallation. Il ne demande pas
  de droits administrateur, et la désinstallation garde toujours les sauvegardes.
- [larp-launcher.exe](https://github.com/kaazyxx/LarpCeption-Launcher/releases/latest/download/larp-launcher.exe) :
  le lanceur seul, sans installation. C'est aussi le fichier que la mise à jour
  automatique télécharge.

LarpCeption lui-même est
téléchargé depuis les [releases de LarpCeption](https://github.com/codyrainy-bit/LarpCeption/releases),
pas depuis ce fork.

## Ce qu'il fait

- **Installe la bonne version de LarpCeption.** LarpCeption publie deux builds :
  `avx2` (Intel Haswell+ et AMD Zen 1+) et `znver4` (AMD Ryzen 7000+ avec
  AVX-512). Le lanceur lit le processeur, télécharge celui qui correspond depuis
  le dépôt GitHub de LarpCeption et vérifie son SHA-256.
- **N'écrase jamais les sauvegardes.** L'installation va dans un dossier à part
  et ne touche jamais `data\` ni `cache\`.
- **Vérifie le PC** (page PC Setup) : fichier d'échange, carte graphique,
  version du pilote, préférence GPU, planification GPU matérielle, mémoire,
  profil de cache de shaders NVIDIA, préréglage, shaders, fichiers du jeu,
  sauvegardes.
- **Règle le jeu** : les 22 réglages que LarpCeption propose, la résolution,
  l'upscaler, la génération d'images, le profil console et le dossier du jeu.
- **Propose des optimisations** (Settings → Graphics) : lit la carte, la VRAM et
  les cœurs logiques, puis liste uniquement les réglages qui changeraient
  vraiment quelque chose, avec la valeur actuelle et la valeur conseillée. Une
  ligne s'applique seule, ou tout d'un coup ; quand tout est déjà bon, la carte
  affiche « Tuned ».
- **Installe les composants** à côté du jeu : DLSS, Streamline, FSR, XeSS,
  Direct3D 12, MFG-Unlocker, SDL3, chacun vérifié par son SHA-256.

## Utilisation

Au premier démarrage, le lanceur cherche le jeu et LarpCeption ; s'il ne trouve
rien, il propose d'installer LarpCeption. Les réglages sont écrits dans le
`settings.ini` de LarpCeption et s'appliquent au prochain lancement du jeu.

La configuration du lanceur reste dans `%APPDATA%\com.larpception.launcher` ;
rien n'est écrit dans le dossier de LarpCeption en dehors de `settings.ini`.

## Compiler

Il faut Node, Rust (toolchain MSVC) et les outils de build Visual Studio 2022.

```
cd launcher
npm install
npm run build
cd src-tauri
cargo build --release
```

`npm run setup` (dans `launcher`) fait tout d'un coup et met
`LARPCEPTION-SETUP.exe` et `larp-launcher.exe` dans `launcher\release`.

L'exécutable est `launcher\src-tauri\target\release\larp-launcher.exe`. Il doit
rester à côté du dossier `shaders\` (la liste des shaders attendus).

## Tests

```
cd launcher/src-tauri
cargo test --release
```

34 tests : choix du build selon le processeur, lecture du SHA-256 publié,
détection de la release déjà installée, chemins d'extraction (rien hors du
paquet, jamais `data\` ni `cache\`), réglages, profil NVIDIA, PC Setup.

## Structure du dépôt

| Dossier | Contenu |
|---|---|
| `launcher/` | le lanceur Tauri (ce que ce fork ajoute) |
| `apps/`, `crates/` | le code de LarpCeption, inchangé |
| `shaders/` | les shaders livrés avec LarpCeption |
| `docs/` | la documentation de LarpCeption |

## Crédits et licence

- **LarpCeption** — [codyrainy-bit/LarpCeption](https://github.com/codyrainy-bit/LarpCeption),
  un fork de `larp`, lui-même dérivé de VIctory par Marvisak.
- **Le lanceur** est une version adaptée du lanceur de **VODKA** par **skuza**
  ([skuza-oss/vodka](https://github.com/skuza-oss/vodka)), construit avec Tauri.

Licence **GPL-3.0-or-later**, voir [LICENSE](LICENSE).

Ce qui a changé par rapport au lanceur de VODKA :

- **le nom, les chemins et les messages** désignent LarpCeption (`bin\larp.exe`) ;
- **la mise à jour automatique** de VODKA est remplacée par l'installation du
  build de LarpCeption qui correspond au processeur, vérifiée par le SHA-256
  que GitHub publie ;
- **les réglages** proposés sont ceux de LarpCeption
  (`crates/larp-game/src/settings.rs` du dépôt LarpCeption) et non ceux de VODKA ;
- **les commandes** envoyées au jeu sont celles de LarpCeption
  (`nv-profile --mb`, `run`, et `LARP_PRELOAD=1` pour préparer les shaders) ;
- **le profil NVIDIA** est lu dans la sortie de `nv-profile` et appliqué avec
  `--mb 2048` (LarpCeption ne renvoie pas de code d'erreur quand le profil
  manque) ;
- **les liens** de la barre latérale pointent vers le dépôt de LarpCeption.

Les options de VODKA que LarpCeption ne connaît pas (effets d'écran, DLSS INT8,
`LARP_MIP_BIAS`, `LARP_OWNED`, `LARP_ASYNC_COMPUTE`, `LARP_GAME_LANGUAGE`,
`LARP_HIDE_PIPELINE_BANNER`, `LARP_DS_TRIGGER_STRENGTH`) ne sont pas proposées.
