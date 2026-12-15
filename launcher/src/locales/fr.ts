import type { Language } from '../types'

/**
 * French. One entry per English source string; anything missing falls back to
 * English (`lookup` in `i18n.ts`).
 *
 * The launcher localises at render time (`localizeHtml` in `main.ts`), so a key
 * is the exact text the interface shows, not an identifier: the same table
 * covers the launcher's own strings and the engine's setting labels and
 * descriptions, which arrive from Rust already in English.
 *
 * Inverse apostrophes (’) are used on purpose: French typography, and they need
 * no escaping inside the single-quoted values.
 */
export const fr: Record<string, string> = {
  // ── Rail, tabs, window chrome ────────────────────────────────────────────
  Play: 'Jouer',
  'PC Setup': 'Configuration PC',
  Settings: 'Réglages',
  Runtimes: 'Composants',
  Console: 'Console',
  'Prepare Shaders': 'Préparer les shaders',
  Graphics: 'Graphismes',
  'Upscaling & Frame Gen': 'Mise à l’échelle et Frame Gen',
  Keybinds: 'Commandes',
  'Game & Paths': 'Jeu et dossiers',
  Advanced: 'Avancé',
  'Auto-saved': 'Enregistré',
  'Reset tab': 'Réinitialiser',
  'Reset this page': 'Réinitialiser cette page',
  'Reset this row': 'Réinitialiser cette ligne',
  'Check updates': 'Vérifier les mises à jour',
  'Check for updates (GitHub, mirror git.gtahub.st)': 'Vérifier les mises à jour (GitHub, miroir git.gtahub.st)',
  'Open the LarpCeption project on GitHub': 'Ouvrir le projet LarpCeption sur GitHub',
  'Open the LarpCeption releases on GitHub': 'Ouvrir les versions de LarpCeption sur GitHub',
  'Join Fluxer': 'Rejoindre Fluxer',
  'LarpCeption community': 'Communauté LarpCeption',
  'Support LarpCeption': 'Soutenir LarpCeption',
  'Buy me a Ko-fi': 'Offrir un Ko-fi',
  'LarpCeption project': 'Projet LarpCeption',
  'LarpCeption install': 'Installation LarpCeption',
  'LarpCeption builds': 'Versions de LarpCeption',
  'Launcher navigation': 'Navigation du launcher',
  Minimize: 'Réduire',
  'Minimize window': 'Réduire la fenêtre',
  Maximize: 'Agrandir',
  'Maximize window': 'Agrandir la fenêtre',
  'Restore window': 'Restaurer la fenêtre',
  'Close window': 'Fermer la fenêtre',
  'Close': 'Fermer',
  'Dismiss notice': 'Masquer le message',
  'Jump to latest': 'Aller au plus récent',
  'Back to the stock Modern PC layout': 'Revenir au profil PC moderne d’origine',
  'Reload': 'Recharger',
  'Later': 'Plus tard',

  // ── Play tab ─────────────────────────────────────────────────────────────
  'Ready to play': 'Prêt à jouer',
  'Stop': 'Arrêter',
  'Cancel': 'Annuler',
  'Starting…': 'Démarrage…',
  'Stopping…': 'Arrêt…',
  'Canceling…': 'Annulation…',
  'Quick settings': 'Réglages rapides',
  'LarpCeption · Quick settings save automatically and apply when the game starts.':
    'LarpCeption · Les réglages rapides sont enregistrés automatiquement et appliqués au démarrage du jeu.',
  '{0} / {1} verified · SHA-256': '{0} / {1} vérifiés · SHA-256',
  '{0}/{1} runtimes verified': '{0}/{1} composants vérifiés',
  'Screen edges': 'Bords de l’écran',
  'Everything is already tuned for {0}.': 'Tout est déjà réglé pour {0}.',
  '{0} changes for {1}. Game settings apply when the game starts; launch options on the next launch.':
    '{0} changements pour {1}. Les réglages du jeu s’appliquent au démarrage ; les options de lancement au prochain lancement.',
  'Apply all ({0})': 'Tout appliquer ({0})',
  'Quick graphics settings': 'Réglages graphiques rapides',
  'Recommended settings': 'Réglages recommandés',
  'Recommended Setup:': 'Configuration recommandée :',
  'Optimizations for this PC': 'Optimisations pour ce PC',
  'Nothing to change: the current settings already match this machine.':
    'Rien à changer : les réglages actuels correspondent déjà à cette machine.',
  'Apply': 'Appliquer',
  'All settings': 'Tous les réglages',
  'Volume': 'Volume',

  // ── Launcher settings: appearance ───────────────────────────────────────
  'Appearance & Language': 'Apparence et langue',
  'Launcher Language': 'Langue du launcher',
  'Changes the language of the LarpCeption launcher interface.':
    'Change la langue de l’interface du launcher LarpCeption.',
  'Interface size': 'Taille de l’interface',
  'Auto grows the launcher with its window, so a maximized window on a big screen gets bigger text and controls.':
    'Auto agrandit le launcher avec sa fenêtre : une fenêtre maximisée sur grand écran donne un texte et des contrôles plus grands.',
  'Color Theme': 'Thème de couleurs',
  'Applies to the LarpCeption launcher and all in-game overlays (F9 performance HUD, F10 menu, pipeline progress). Default: Ember.':
    'S’applique au launcher LarpCeption et à tous les overlays en jeu (HUD F9, menu F10, progression des pipelines). Par défaut : Ember.',
  'Palette Studio': 'Studio de palette',
  'Fine-tune individual background, surface, text, and accent colors for both launcher and overlays.':
    'Ajuste séparément les couleurs de fond, de surface, de texte et d’accent, pour le launcher comme pour les overlays.',
  'Close Palette Studio': 'Fermer le studio de palette',
  'Color Presets': 'Palettes prêtes',
  'Quick Swatches': 'Nuances rapides',
  'Copy CSS Tokens': 'Copier les jetons CSS',
  'Copy': 'Copier',
  'Copied': 'Copié',
  'All 14 CSS Tokens': 'Les 14 jetons CSS',
  'Customize': 'Personnaliser',
  'Amber': 'Ambre',
  'Blue': 'Bleu',
  'Red': 'Rouge',
  'Magenta': 'Magenta',
  'White': 'Blanc',
  'Apply Best RTX Setup': 'Appliquer la configuration RTX optimale',

  // ── Graphics tab ─────────────────────────────────────────────────────────
  'Modified from default': 'Modifié',
  'Untested engine graphics': 'Réglages moteur non testés',
  'Filter advanced settings': 'Filtrer les réglages avancés',
  'Filter advanced & engine settings…': 'Filtrer les réglages avancés et moteur…',
  'Post-Processing & Screen Effects': 'Post-traitement et effets d’écran',
  'World & Performance': 'Monde et performances',
  'Paths & Driver Profile': 'Chemins et profil pilote',
  'Resolution': 'Résolution',
  'Size of the game window.': 'Taille de la fenêtre de jeu.',
  'Upscaler': 'Mise à l’échelle',
  'Draws at a lower resolution and upscales the picture.':
    'Rend à une résolution plus basse puis agrandit l’image.',
  'Frame generation': 'Génération d’images',
  'Auto': 'Auto',
  'Default': 'Par défaut',
  'On': 'Activé',
  'Off': 'Désactivé',
  'Full': 'Complet',
  'Windowed': 'Fenêtré',
  'Borderless': 'Sans bordure',
  'borderless': 'sans bordure',
  'full': 'complet',
  'off': 'désactivé',

  // ── Launch fields ────────────────────────────────────────────────────────
  'Console Profile': 'Profil console',
  'Series S uses less VRAM and hits 60 FPS more easily; Series X uses higher console presets.':
    'Series S utilise moins de VRAM et atteint 60 FPS plus facilement ; Series X applique des préréglages console plus élevés.',
  'Series S': 'Series S',
  'Series X': 'Series X',
  'Mod Menu (Yasmani)': 'Menu de mods (Yasmani)',
  'Starts Yasmani.exe with the game so the trainer injects itself; F4 opens it in game. Turn it off to launch a clean game.':
    'Lance Yasmani.exe avec le jeu pour que le trainer s’injecte ; F4 l’ouvre en jeu. Désactive-le pour lancer un jeu propre.',
  'Yasmani Executable': 'Exécutable Yasmani',
  'Path to Yasmani.exe. Leave it blank to keep the mod menu off.':
    'Chemin vers Yasmani.exe. Laisse vide pour garder le menu de mods désactivé.',
  'Built-in MFG-Unlocker': 'MFG-Unlocker intégré',
  'Unlocks DLSS Frame Generation beyond 2x. RTX 50: native, nothing needed. RTX 40: built into LarpCeption. RTX 20/30: needs Streamline and the MFG-Unlocker from Runtimes (PC Setup says what is missing).':
    'Débloque la DLSS Frame Generation au-delà du 2x. RTX 50 : natif, rien à faire. RTX 40 : intégré à LarpCeption. RTX 20/30 : il faut Streamline et le MFG-Unlocker depuis Composants (Configuration PC indique ce qui manque).',
  'Custom MFG-Unlocker DLL': 'DLL MFG-Unlocker personnalisée',
  'Optional override DLL path. Leave blank to use the built-in verified mfg/MFGUnlocker.dll.':
    'Chemin DLL facultatif. Laisse vide pour utiliser le mfg/MFGUnlocker.dll intégré et vérifié.',
  'Performance Overlay': 'Overlay de performances',
  'Shows frame time, FPS, and VRAM usage on screen (toggle anytime with F9).':
    'Affiche le temps d’image, les FPS et l’usage VRAM à l’écran (bascule avec F9).',
  'Hide Compiling Pipelines Banner': 'Masquer la bannière de compilation des pipelines',
  'Hides the top-of-screen "Compiling pipelines" progress bar while keeping background pipeline compilation active.':
    'Masque la barre « Compiling pipelines » en haut de l’écran tout en gardant la compilation en arrière-plan.',
  'Skip Intro Movies': 'Passer les vidéos d’intro',
  'Jumps straight past startup logos to the title screen.':
    'Saute directement les logos de démarrage jusqu’à l’écran-titre.',
  'Minimize Launcher While Playing': 'Réduire le launcher pendant le jeu',
  'Minimizes the launcher window when the game starts and restores it on exit. Also prevents the launcher window from interfering with NVIDIA Instant Replay.':
    'Réduit la fenêtre du launcher au démarrage du jeu et la restaure à la sortie. Empêche aussi le launcher de gêner NVIDIA Instant Replay.',
  'Game Language': 'Langue du jeu',
  'Overrides the in-game text and subtitle language (LARP_GAME_LANGUAGE). Leave on System Default to match Windows.':
    'Force la langue des textes et sous-titres du jeu (LARP_GAME_LANGUAGE). Laisse sur Système pour suivre Windows.',
  'System Default': 'Système',
  'Ultrawide': 'Ultra-large',
  'For 3440×1440 (21:9) and 5120×1440 (32:9) only: the two sizes LarpCeption presents with its own output mode instead of a scaled 16:9 stage. Pair it with HUD placement = screen edges so the radar and the meters reach the corners.':
    'Uniquement pour 3440×1440 (21:9) et 5120×1440 (32:9) : les deux tailles que LarpCeption présente avec son propre mode de sortie au lieu d’une scène 16:9 mise à l’échelle. À combiner avec Placement du HUD = bords de l’écran pour que le radar et les jauges atteignent les coins.',
  'Allow Tearing (VRR / Low Latency)': 'Autoriser le tearing (VRR / faible latence)',
  'Uses DXGI tearing presents for lowest latency and G-SYNC/FreeSync. Turn Off if you see a horizontal tear line on non-VRR or hybrid laptop displays.':
    'Utilise les présentations tearing DXGI pour une latence minimale et G-SYNC/FreeSync. Désactive si tu vois une ligne de déchirure horizontale sur un écran sans VRR ou un portable hybride.',
  'VSync': 'VSync',
  'Locks presents to your display refresh (sync interval 1) to eliminate screen tearing, including with DLSS Frame Generation when supported by your driver.':
    'Verrouille les présentations sur le rafraîchissement de l’écran (intervalle 1) pour supprimer le tearing, y compris avec la génération d’images DLSS si le pilote le permet.',
  'Async Compute Queue': 'File de calcul asynchrone',
  'Runs compute workloads on a dedicated D3D12 compute queue for higher 1% lows. Turn Off if you experience GPU device-removed crashes on older drivers.':
    'Exécute les calculs sur une file D3D12 dédiée pour de meilleurs 1 % lows. Désactive en cas de crash « device removed » sur des pilotes plus anciens.',
  'Dynamic Weather Fix (Experimental)': 'Correctif météo dynamique (expérimental)',
  'Fixes stuck weather locks, seasonal schedule progression, and day-0 forecast wraparound (ported from sov87/larp-weather-fix). Off by default.':
    'Corrige les météos bloquées, la progression des saisons et le débordement des prévisions (porté de sov87/larp-weather-fix). Désactivé par défaut.',
  'Stream Budget': 'Budget de streaming',
  'Caps texture and geometry streaming memory requested by the title.':
    'Plafonne la mémoire de streaming de textures et de géométrie demandée par le jeu.',
  'Card VRAM Budget': 'Budget VRAM de la carte',
  'Caps the VRAM allocation budget used by the compatibility layer.':
    'Plafonne le budget d’allocation VRAM utilisé par la couche de compatibilité.',
  'DirectStorage Cache Cap': 'Limite du cache DirectStorage',
  'Maximum decoded data kept in the DirectStorage disk cache.':
    'Quantité maximale de données décodées gardées dans le cache disque DirectStorage.',
  'Texture Retention Cache Budget': 'Budget du cache de rétention de textures',
  'Optional MiB cap (LARP_KEPT_MIPS_MB) for keeping streamed texture mips resident in VRAM. Leave blank for Auto (128–512 MiB); 16–32 GB GPUs can raise this (e.g. 1024–2048) to reduce re-uploads.':
    'Plafond facultatif en MiB (LARP_KEPT_MIPS_MB) pour garder les mips de textures en VRAM. Laisse vide pour Auto (128–512 MiB) ; les cartes de 16–32 Go peuvent monter (ex. 1024–2048) pour réduire les re-téléversements.',
  'Subrender Workers': 'Threads de sous-rendu',
  'Command recording threads (valid range: 5–8; runtime clamps outside this range).':
    'Threads d’enregistrement des commandes (plage valide : 5–8 ; le runtime borne en dehors).',
  'Lazy Pipeline Compilation': 'Compilation de pipelines paresseuse',
  'Developer/benchmark shortcut — keep Off for normal gameplay to avoid 2–8s single-threaded compile freezes.':
    'Raccourci développeur/benchmark — laisse désactivé en jeu normal pour éviter des gels de compilation monothread de 2–8 s.',
  'Texture Mip Bias': 'Biais de mip des textures',
  'Overrides layer texture mip bias. Negative values make textures sharper.':
    'Force le biais de mip des textures de la couche. Les valeurs négatives rendent les textures plus nettes.',
  'DLSS Render Preset': 'Preset de rendu DLSS',
  'Transformer / CNN render preset for DLSS. Layer defaults to Preset K.':
    'Preset de rendu Transformer / CNN pour DLSS. La couche utilise Preset K par défaut.',
  'DLSS INT8 Acceleration (RTX 20/30)': 'Accélération DLSS INT8 (RTX 20/30)',
  'Hardware INT8 Tensor Core kernels for DLSS SR & Ray Reconstruction on RTX 20/30 GPUs (dlssg_sm86). Auto accelerates RR (all modes) & SR Performance/Ultra Perf; Preset M/L forces INT8 on all quality modes including Quality. With the MFG Unlocker on, the INT8 package does DLSS frame generation itself and the Unlocker is not loaded (the two crash together).':
    'Noyaux Tensor Core INT8 matériels pour DLSS SR et le Ray Reconstruction sur RTX 20/30 (dlssg_sm86). Auto accélère RR (tous modes) et SR Performance/Ultra Perf ; Preset M/L force INT8 sur tous les modes de qualité, Quality inclus. MFG Unlocker activé, le paquet INT8 fait lui-même la génération d’images et l’Unlocker n’est pas chargé (les deux plantent ensemble).',
  'Ultimate Edition': 'Ultimate Edition',
  'Vice City Pack': 'Pack Vice City',
  'Owned add-on entitlement · 9PLVSSH8849X': 'Extension possédée · 9PLVSSH8849X',
  'Owned add-on entitlement · 9PN4LLBR8RCH': 'Extension possédée · 9PN4LLBR8RCH',

  // ── Paths ────────────────────────────────────────────────────────────────
  'Game Folder': 'Dossier du jeu',
  'Folder containing game_scarlett_master.exe': 'Dossier contenant game_scarlett_master.exe',
  'LarpCeption Core (larp.exe)': 'Cœur LarpCeption (larp.exe)',
  'Path to larp.exe': 'Chemin vers larp.exe',
  'Data Directory': 'Dossier de données',
  'Saves and settings.ini': 'Sauvegardes et settings.ini',
  'Shader Cache Directory': 'Dossier du cache de shaders',
  'Compiled shaders and pipeline cache': 'Shaders compilés et cache de pipelines',
  'Controls Layout (controls.ini)': 'Disposition des commandes (controls.ini)',
  'Leave blank: the launcher writes controls.ini beside larp.exe':
    'Laisse vide : le launcher écrit controls.ini à côté de larp.exe',
  'Shader Replacements Folder': 'Dossier des shaders de remplacement',
  'Leave blank to use bundled shader-replace/': 'Laisse vide pour utiliser shader-replace/ fourni',
  'Game': 'Jeu',
  'Data': 'Données',
  'Cache': 'Cache',
  'Shaders': 'Shaders',
  'Controls': 'Commandes',
  'Browse': 'Parcourir',
  'Pick folder': 'Choisir un dossier',
  'Choose your game folder': 'Choisis le dossier du jeu',
  'Clear': 'Effacer',
  'Open Folder': 'Ouvrir le dossier',
  'Open Logs Folder': 'Ouvrir le dossier des logs',
  'Locate larp.exe': 'Localiser larp.exe',
  'Copy runtime folder path': 'Copier le chemin du dossier du composant',

  // ── Keybinds: groups, actions, descriptions ─────────────────────────────
  Movement: 'Déplacement',
  'Walk, run and drive with the same four keys — on AZERTY they sit on Z Q S D':
    'Marcher, courir et conduire avec les mêmes quatre touches — sur AZERTY elles sont sur Z Q S D',
  'Forward / Accelerate / Climb': 'Avant / Accélérer / Grimper',
  'Walk forward, run, accelerate a car or boat, or climb in an aircraft.':
    'Avance, cours, accélère une voiture ou un bateau, grimpe dans un avion.',
  'Back / Brake / Descend': 'Arrière / Freiner / Descendre',
  'Walk backward, brake and reverse, or descend in an aircraft.':
    'Recule, freine et fait marche arrière, descend dans un avion.',
  'Left / Steer Left': 'Gauche / Braquer à gauche',
  'Strafe on foot, steer left at the wheel or in the air.':
    'Pas de côté à pied, braque à gauche au volant ou en vol.',
  'Right / Steer Right': 'Droite / Braquer à droite',
  'Strafe on foot, steer right at the wheel or in the air.':
    'Pas de côté à pied, braque à droite au volant ou en vol.',
  'Sprint / Run': 'Sprint / Courir',
  'Holds the run. A physical pad keeps its own sprint; this key only matters for keyboard play.':
    'Maintient la course. Une manette garde son propre sprint ; cette touche ne sert qu’au clavier.',
  'On Foot': 'À pied',
  'Confirm / Accept': 'Valider / Accepter',
  'Validates a prompt or a menu entry.': 'Valide une invite ou une entrée de menu.',
  'Jump / Climb / Boat Jump / Handbrake': 'Sauter / Grimper / Saut de bateau / Frein à main',
  'Jumps and climbs on foot, jumps waves in a boat, and is the handbrake in a car. Space in the stock layout.':
    'Saute et grimpe à pied, saute les vagues en bateau et sert de frein à main en voiture. Espace dans la disposition d’origine.',
  'Melee / Reload': 'Corps à corps / Recharger',
  'Punches unarmed, reloads with a weapon, and backs out of menus.':
    'Frappe à mains nues, recharge avec une arme et sort des menus.',
  'Reloads the equipped weapon without leaving the aim.':
    'Recharge l’arme équipée sans quitter la visée.',
  'Cancel / Back': 'Annuler / Retour',
  'Backs out of a menu or cancels the current action.':
    'Sort d’un menu ou annule l’action en cours.',
  'Enter / Exit Vehicle': 'Entrer / Sortir du véhicule',
  'Gets in, hijacks, or gets out. Works the same for cars and boats.':
    'Monte, détourne ou descend. Identique pour les voitures et les bateaux.',
  'Interact / Context': 'Interagir / Contexte',
  'Contextual action: pick up, talk, open, use.':
    'Action contextuelle : ramasser, parler, ouvrir, utiliser.',
  'Weapon Wheel': 'Roue des armes',
  'Opens the weapon wheel; the mouse picks the item and the wheel scrolls through it.':
    'Ouvre la roue des armes ; la souris choisit l’objet et la molette la parcourt.',
  'Cover / Vehicle Fire': 'Couverture / Tir depuis véhicule',
  'Takes cover on foot, fires from a car or a boat.':
    'Se met à couvert à pied, tire depuis une voiture ou un bateau.',
  'Crouch / Horn / Landing Gear': 'S’accroupir / Klaxon / Train d’atterrissage',
  'Crouches on foot, sounds the horn at the wheel, works the landing gear in an aircraft.':
    'S’accroupit à pied, klaxonne au volant, actionne le train d’atterrissage en avion.',
  'Look Behind': 'Regarder derrière',
  'Looks over the shoulder on foot and at the wheel.':
    'Regarde par-dessus l’épaule à pied et au volant.',
  'Focus / Special Ability': 'Concentration / Capacité spéciale',
  'Triggers the characters special ability with one key.':
    'Déclenche la capacité spéciale du personnage avec une touche.',
  'Slow Walk (hold)': 'Marche lente (maintenir)',
  'Shrinks the left stick to Walk Scale while held. Unbound by default.':
    'Réduit le stick gauche à l’échelle de marche tant que la touche est tenue. Non assigné par défaut.',
  'Camera & Menus': 'Caméra et menus',
  'Change Camera': 'Changer de caméra',
  'Cycles the camera distance and the first-person view.':
    'Fait défiler les distances de caméra et la vue à la première personne.',
  'Pause Menu': 'Menu pause',
  'Opens the pause menu and the map.': 'Ouvre le menu pause et la carte.',
  Pause: 'Pause',
  'A second, dedicated pause key for players who keep Esc for menus.':
    'Une seconde touche de pause dédiée, pour ceux qui gardent Esc pour les menus.',
  Map: 'Carte',
  'Opens the world map directly.': 'Ouvre directement la carte du monde.',
  'Mouse → Right Stick (hold)': 'Souris → Stick droit (maintenir)',
  'Hold under Mouse Camera = direct: the mouse steers the 360-degree right stick, for minigames. Alt by default.':
    'À maintenir avec Caméra souris = direct : la souris pilote le stick droit 360°, pour les mini-jeux. Alt par défaut.',
  Triggers: 'Gâchettes',
  'Left mouse is the right trigger, right mouse the left trigger':
    'Clic gauche = gâchette droite, clic droit = gâchette gauche',
  'Aim / Brake / Reverse': 'Viser / Freiner / Reculer',
  'Aims on foot, brakes and reverses at the wheel. Right mouse in the stock layout.':
    'Vise à pied, freine et recule au volant. Clic droit dans la disposition d’origine.',
  'Fire / Accelerate (Gas)': 'Tirer / Accélérer (gaz)',
  'Fires on foot, accelerates in a car or a boat. Left mouse in the stock layout.':
    'Tire à pied, accélère en voiture ou en bateau. Clic gauche dans la disposition d’origine.',
  'D-Pad': 'Croix directionnelle',
  'Phone / D-Pad Up': 'Téléphone / Croix haut',
  'Opens the phone on foot.': 'Ouvre le téléphone à pied.',
  'Character Wheel / Zoom': 'Roue des personnages / Zoom',
  'Character wheel on foot, radar zoom in a vehicle.':
    'Roue des personnages à pied, zoom du radar en véhicule.',
  'Radio / Vehicle Menu': 'Radio / Menu véhicule',
  'Radio station on foot, indicator or vehicle menu at the wheel.':
    'Station de radio à pied, clignotant ou menu véhicule au volant.',
  'Interact / Partner Menu': 'Interagir / Menu partenaire',
  'Context interact and the partner menu.':
    'Interaction contextuelle et menu du partenaire.',
  'Vehicles & Boats': 'Véhicules et bateaux',
  'Cars & bikes': 'Voitures et motos',
  'Boats': 'Bateaux',
  'Needs Keyboard Driving on; the on-foot action of the key is replaced at the wheel':
    'Nécessite Conduite clavier ; l’action à pied de la touche est remplacée au volant',
  'Horn (hold)': 'Klaxon (maintenir)',
  'Sounds the horn in cars, boats and bikes while Keyboard Driving is on. Unbound by default.':
    'Klaxonne en voiture, bateau et moto quand Conduite clavier est active. Non assigné par défaut.',
  'Radio / Vehicle Menu (hold)': 'Radio / Menu véhicule (maintenir)',
  'Opens the radio at the wheel. Unbound by default.':
    'Ouvre la radio au volant. Non assigné par défaut.',
  Headlights: 'Phares',
  'Toggles headlights without ducking at the wheel. Unbound by default.':
    'Allume les phares sans se baisser au volant. Non assigné par défaut.',
  Handbrake: 'Frein à main',
  'The handbrake under Keyboard Driving. Space by default, the same key as Jump.':
    'Le frein à main sous Conduite clavier. Espace par défaut, la même touche que Sauter.',
  'Puzzle Drag': 'Glisser de stick (énigmes)',
  'Hold the key and move the mouse; the stick stays where you leave it':
    'Maintiens la touche et bouge la souris ; le stick reste où tu le laisses',
  'Left Stick Drag': 'Glisser stick gauche',
  'Slides, drags, turns and dials with the mouse. The camera pauses while held. Unbound in Modern, MB4 in Classic.':
    'Fait glisser, tourner et pivoter à la souris. La caméra se met en pause tant que la touche est tenue. Non assigné en Modern, MB4 en Classic.',
  'Right Stick Drag': 'Glisser stick droit',
  'Same for puzzles that ask for the right stick. Unbound in Modern, MB5 in Classic.':
    'Idem pour les énigmes qui demandent le stick droit. Non assigné en Modern, MB5 en Classic.',
  'Aircraft (Pilot Seat)': 'Avion (siège pilote)',
  'Planes and helicopters; NumLock on for the numpad keys':
    'Avions et hélicoptères ; Verr Num activé pour le pavé numérique',
  'Throttle Up / Climb': 'Gaz + / Monter',
  'Increases throttle and climbs. Num + in the Classic layout.':
    'Augmente les gaz et fait monter. Num + en Classic.',
  'Throttle Down / Descend': 'Gaz − / Descendre',
  'Cuts throttle and descends. Num - in the Classic layout.':
    'Coupe les gaz et fait descendre. Num − en Classic.',
  'Yaw Left': 'Lacet à gauche',
  'Rudder left.': 'Gouverne à gauche.',
  'Yaw Right': 'Lacet à droite',
  'Rudder right.': 'Gouverne à droite.',
  'Nose Down': 'Piquer du nez',
  'Pushes the nose down.': 'Fait piquer l’appareil.',
  'Nose Up': 'Cabrer',
  'Pulls the nose up.': 'Fait cabrer l’appareil.',
  'Roll Left': 'Roulis à gauche',
  'Banks left.': 'Incline à gauche.',
  'Roll Right': 'Roulis à droite',
  'Banks right.': 'Incline à droite.',
  'Fire Aircraft Weapons': 'Tirer avec l’avion',
  'Fires whatever the aircraft carries.': 'Tire ce que l’appareil embarque.',
  'Landing Gear': 'Train d’atterrissage',
  'Retracts and lowers the landing gear.': 'Rentre et sort le train d’atterrissage.',
  'Unbound': 'Non assigné',
  'Not bound': 'Non assigné',
  'Click any binding to rebind with keyboard, mouse buttons (LMB-MB5), or scroll wheel. Esc cancels capture. Keys are stored as the character your layout types, so AZERTY, QWERTZ and Dvorak all work.':
    'Clique une assignation pour la changer au clavier, aux boutons de souris (LMB-MB5) ou à la molette. Esc annule la capture. Les touches sont enregistrées comme le caractère tapé par ta disposition : AZERTY, QWERTZ et Dvorak fonctionnent.',
  'Press key / mouse…': 'Appuie sur une touche / un bouton…',
  'Bind Escape key': 'Assigner la touche Échap',
  'Esc': 'Échap',
  'Controls profile': 'Profil de commandes',
  'Modern PC': 'PC moderne',
  'Classic PC': 'PC classique',
  'AZERTY (ZQSD)': 'AZERTY (ZQSD)',
  'Custom': 'Personnalisé',
  'Reference — what each key does in game': 'Référence — ce que fait chaque touche en jeu',
  'On foot': 'À pied',
  'In a vehicle': 'En véhicule',
  'In the air': 'En vol',
  'Menus': 'Menus',
  'Loading controls.ini…': 'Chargement de controls.ini…',
  'Move / strafe': 'Se déplacer / pas de côté',
  'Run / sprint': 'Courir / sprint',
  'Jump / climb': 'Sauter / grimper',
  'Crouch / stealth': 'S’accroupir / discrétion',
  'Take cover': 'Se mettre à couvert',
  'Enter / exit vehicle': 'Entrer / sortir du véhicule',
  'Weapon wheel': 'Roue des armes',
  'Slow walk': 'Marche lente',
  'Pause menu': 'Menu pause',
  'World map': 'Carte du monde',

  // ── Engine graphics settings: labels ─────────────────────────────────────
  Aircraft: 'Avion',
  'Input Mode': 'Mode d’entrée',
  Language: 'Langue',
  'Button Prompts': 'Invites de boutons',
  'Display language for the menu, performance overlay and advisor. Takes effect immediately.':
    'Langue du menu, de l’overlay de performances et de l’assistant. Prend effet immédiatement.',
  'DualSense Adaptive Triggers': 'Gâchettes adaptatives DualSense',
  'Forwards the game\'s own PS5 trigger effects to L2/R2 (gun resistance, the throttle notch in cars), with the PS5 rumble curve and the light bar. On by itself as soon as a DualSense connects. DualSense only: the DualShock 4 has no adaptive trigger motors. The throttle notch is a physical stop at about 70 % of R2 that the game asks for: turn this off if a car feels blocked halfway and never accelerates fully.':
    'Transmet à L2/R2 les effets de gâchette PS5 du jeu (résistance des armes, cran de l’accélérateur en voiture), avec la courbe de vibration PS5 et la barre lumineuse. S’active seul dès qu’une DualSense se connecte. DualSense uniquement : la DualShock 4 n’a pas de moteurs de gâchette adaptative. Le cran de l’accélérateur est une butée physique à environ 70 % de R2 demandée par le jeu : désactive si une voiture semble bloquée à mi-course et n’accélère jamais à fond.',
  'Controller Reader': 'Lecteur de manettes',
  'Which layer reads the pads. Auto loads SDL3.dll when it sits beside larp.exe, which reads any pad — but SDL drops the DualShock 4 / DualSense touchpad click, and the adaptive triggers and light bar need the engine\'s own reader. PlayStation (HID) keeps SDL out of the way, so the touchpad opens the map and the trigger effects work on a PlayStation pad.':
    'Quelle couche lit les manettes. Auto charge SDL3.dll s’il est à côté de larp.exe, ce qui lit n’importe quelle manette — mais SDL perd le clic du pavé tactile DualShock 4 / DualSense, et les gâchettes adaptatives comme la barre lumineuse ont besoin du lecteur propre au moteur. PlayStation (HID) écarte SDL : le pavé tactile ouvre la carte et les effets de gâchette fonctionnent sur une manette PlayStation.',
  'Auto (SDL3)': 'Auto (SDL3)',
  'PlayStation (HID)': 'PlayStation (HID)',
  'DualSense Haptics (USB)': 'Retour haptique DualSense (USB)',
  'Trigger Feedback': 'Retour de gâchette',
  'Light Bar': 'Barre lumineuse',
  'HUD placement': 'Placement du HUD',
  'HUD scale': 'Échelle du HUD',
  'Frame-rate cap': 'Plafond de FPS',
  'Frame generator': 'Générateur d’images',
  'Upscaler mode': 'Mode de mise à l’échelle',
  'Upscaler sharpening': 'Netteté de la mise à l’échelle',
  Boost: 'Boost',
  CAS: 'CAS',
  DLSS: 'DLSS',
  FSR: 'FSR',
  RCAS: 'RCAS',
  XeSS: 'XeSS',
  Gamma: 'Gamma',
  'Motion blur': 'Flou de mouvement',
  'Motion blur limit': 'Limite du flou de mouvement',
  'Motion blur scale': 'Intensité du flou de mouvement',
  'Texture detail': 'Détail des textures',
  Exposure: 'Exposition',
  'Exposure (EV)': 'Exposition (EV)',
  'Sync interval': 'Intervalle de synchronisation',
  'Temporal anti-aliasing': 'Anticrénelage temporel',
  'First-person view': 'Vue à la première personne',
  'Minigames & larp': 'Mini-jeux et larp',
  'NVIDIA Reflex': 'NVIDIA Reflex',
  'NVAPI CPU-Visible VRAM (CVV)': 'VRAM visible CPU via NVAPI (CVV)',
  "Render scale (title's)": 'Échelle de rendu (du jeu)',
  'Off (0)': 'Désactivé (0)',
  '−1 Level': '−1 niveau',
  '−2 Levels': '−2 niveaux',

  // ── Engine graphics settings: descriptions ───────────────────────────────
  "The glyphs on screen. Auto follows what is connected: PlayStation symbols on a DualSense or DualShock 4, Xbox letters on an XInput pad, keyboard keys with no pad at all.":
    'Les glyphes affichés. Auto suit ce qui est branché : symboles PlayStation sur une DualSense ou une DualShock 4, lettres Xbox sur une manette XInput, touches du clavier sans manette.',
  'Which devices the engine answers. Keyboard & Mouse is the default: the controls.ini layout and raw mouse look stay live even with a pad plugged in. Auto used to hand everything to whichever device moved last - any pad press mutes the keyboard for 300 ms, so the keys look dead with a controller connected. Gamepad switches the whole keyboard/mouse layer off, bindings included.':
    'Les périphériques auxquels le moteur répond. Clavier et souris est le réglage par défaut : la disposition controls.ini et la visée souris brute restent actives même avec une manette branchée. Auto donnait la main au dernier périphérique utilisé : chaque appui sur la manette coupe le clavier 300 ms, les touches semblent donc mortes manette branchée. Manette coupe toute la couche clavier/souris, assignations comprises.',
  "Forwards the game's own PS5 trigger effects to L2/R2 (gun resistance, the throttle notch in cars), with the PS5 rumble curve and the light bar. On by itself as soon as a DualSense connects. DualSense only: the DualShock 4 has no adaptive trigger motors.":
    'Transmet à L2/R2 les effets de gâchette PS5 du jeu (résistance des armes, cran de l’accélérateur en voiture), avec la courbe de vibration PS5 et la barre lumineuse. S’active seul dès qu’une DualSense se connecte. DualSense uniquement : la DualShock 4 n’a pas de moteurs de gâchette adaptative.',
  "How the game's trigger rumble reaches a DualSense. Vibration is the PS5 behaviour; Rigid Wall swaps the vibration for a hard stop, which some players prefer with weapons.":
    'Comment la vibration des gâchettes du jeu arrive sur une DualSense. Vibration est le comportement PS5 ; Mur rigide remplace la vibration par une butée dure, que certains préfèrent avec les armes.',
  "Plays the game's PS5 haptic effects on the controller's actuators. DualSense over a USB cable only; the controller speaker stays silent. Disabled on the DualShock 4.":
    'Joue les effets haptiques PS5 du jeu sur les actuateurs de la manette. DualSense en USB uniquement ; le haut-parleur de la manette reste muet. Désactivé sur la DualShock 4.',
  'Dynamic follows the game (police lights flash red and blue, as on PS5).':
    'Dynamique suit le jeu (les gyrophares clignotent en rouge et bleu, comme sur PS5).',
  'Experimental radar size, anchored at the bottom left.':
    'Taille de radar expérimentale, ancrée en bas à gauche.',
  'Where the radar and the meters sit on an ultrawide screen: Centered keeps the 16:9 HUD in the middle, Screen edges puts them at the corners. Only changes anything at 3440×1440 or 5120×1440.':
    'Où se placent le radar et les jauges sur un écran ultra-large : Centré garde le HUD 16:9 au milieu, Bords de l’écran les met dans les coins. Ne change rien hors 3440×1440 ou 5120×1440.',
  'Display refreshes a frame; it sets the frame rate only while the frame-rate cap is 0.':
    'L’écran rafraîchit une image ; ne fixe la cadence que si le plafond de FPS est à 0.',
  'Frames a second the title aims for: the frame interval it asks for and the least step of its game clock.':
    'Images par seconde visées par le jeu : l’intervalle d’image qu’il demande et le pas minimal de son horloge.',
  'Output size the title renders at: its window, its back buffers and the targets sized from the output (the render size is a part of it).':
    'Taille de sortie à laquelle le jeu rend : sa fenêtre, ses back buffers et les cibles dimensionnées depuis la sortie (la taille de rendu en fait partie).',
  'The title\'s own render size as a part of the output size; while DLSS or FSR upscales its size is used instead.':
    'La taille de rendu propre au jeu, en fraction de la sortie ; quand DLSS ou FSR met à l’échelle, c’est la leur qui s’applique.',
  'Render size while DLSS, FSR or DittoSR upscales, each side as a part of the output\'s: native 1 (anti-aliasing alone), ultra quality 0.77, quality 0.667, balanced 0.58, performance 0.5, ultra performance 0.333, to the nearest multiple of 16 pixels.':
    'Taille de rendu quand DLSS, FSR ou DittoSR met à l’échelle, chaque côté en fraction de la sortie : native 1 (anticrénelage seul), ultra qualité 0,77, qualité 0,667, équilibré 0,58, performance 0,5, ultra performance 0,333, au multiple de 16 pixels le plus proche.',
  "Pictures generated between the title's frames: one to five to each (2x to 6x; FSR and DittoSR make one). Needs DLSS, FSR or DittoSR upscaling.":
    'Images générées entre les images du jeu : une à cinq par image (2x à 6x ; FSR et DittoSR n’en font qu’une). Nécessite une mise à l’échelle DLSS, FSR ou DittoSR.',
  "What upscales the picture: NVIDIA DLSS, AMD FSR (FSR 4 on the AMD cards that have it, else FSR 3.1), DittoSR (its folder dittosr beside larp.exe, or LARP_DITTOSR_PATH), or Intel XeSS (xess\\libxess.dll beside larp.exe, or LARP_XESS_PATH), in place of the title's own, which renders at two thirds of the output size (off).":
    'Ce qui met l’image à l’échelle : NVIDIA DLSS, AMD FSR (FSR 4 sur les cartes AMD qui le supportent, sinon FSR 3.1), DittoSR (son dossier dittosr à côté de larp.exe, ou LARP_DITTOSR_PATH), ou Intel XeSS (xess\\libxess.dll à côté de larp.exe, ou LARP_XESS_PATH), à la place de celui du jeu, qui rend aux deux tiers de la sortie (désactivé).',
  "What generates the pictures between the title's frames: NVIDIA DLSS frame generation, AMD FSR's, MVFG, the layer's own (any card, up to 6x), or DittoSR's (its ini's frame_gen=1). Each works with each upscaler.":
    'Ce qui génère les images entre celles du jeu : la génération d’images NVIDIA DLSS, celle d’AMD FSR, MVFG, celle de la couche (toute carte, jusqu’à 6x) ou celle de DittoSR (frame_gen=1 dans son ini). Chacune fonctionne avec chaque upscaler.',
  "Sharpening of the upscaled picture: FSR's own under FSR, NVIDIA Image Scaling's under DLSS, none with the title's own upscaler. DittoSR sharpens by its own dittosr.ini (sharpness). The title's own sharpening never runs with an upscaler.":
    'Netteté de l’image mise à l’échelle : celle de FSR sous FSR, celle de NVIDIA Image Scaling sous DLSS, aucune avec l’upscaler du jeu. DittoSR se règle par son dittosr.ini (sharpness). La netteté du jeu ne tourne jamais avec un upscaler.',
  "The title's temporal anti-aliasing: 0 turns it off, above 0 on. Under DLSS, FSR and DittoSR the title already runs its FidelityFX path instead of its own TAA2 pass, so leave it at default (the title's own value).":
    'L’anticrénelage temporel du jeu : 0 le coupe, au-dessus de 0 il est actif. Sous DLSS, FSR et DittoSR le jeu passe déjà par son chemin FidelityFX au lieu de sa passe TAA2, laisse donc la valeur par défaut.',
  "The title's motion blur.": 'Le flou de mouvement du jeu.',
  "Strength of the motion blur, a factor on its length (the title's default is 1).":
    'Force du flou de mouvement, un facteur sur sa longueur (valeur du jeu : 1).',
  "Longest blur, the limit of the motion blur's length (the title's default is 16).":
    'Flou maximal, la limite de longueur du flou de mouvement (valeur du jeu : 16).',
  "The picture's gamma, 2.4 at the title's default of 15 (gamma x 0.0533 + 1.6).":
    'Gamma de l’image, 2,4 pour la valeur 15 du jeu (gamma x 0,0533 + 1,6).',
  'Live brightness offset in EV for the finished picture (-2.0 to +2.0 EV). Works immediately without restarting.':
    'Décalage de luminosité en EV appliqué à l’image finale (-2,0 à +2,0 EV). S’applique immédiatement, sans redémarrer.',
  'Streamed textures one or two levels coarser than the title asks for, at every distance: each level down takes about three quarters off the nearest textures\' memory on the card. For a card whose memory fills (the VRAM row of the panel, F9).':
    'Textures streamées un ou deux niveaux plus grossières que demandé, à toute distance : chaque niveau en moins retire environ trois quarts de la mémoire des textures proches sur la carte. Pour une carte dont la mémoire sature (ligne VRAM du panneau, F9).',
  'The driver starts each frame\'s game tick as late as the card can take the frame, so what the pad does shows sooner. Boost also holds the card at its highest clock. NVIDIA cards.':
    'Le pilote lance le tick de jeu de chaque image le plus tard possible, pour que les actions de la manette s’affichent plus tôt. Boost maintient aussi la carte à sa fréquence maximale. Cartes NVIDIA.',
  "The view from the character's eyes, on foot and driving (the title has it, no control of its reaches it). F7 switches it too. Game build 1.0.2.1 only.":
    'La vue depuis les yeux du personnage, à pied comme au volant (le jeu l’a, aucune commande n’y mène). F7 la bascule aussi. Build 1.0.2.1 du jeu uniquement.',

  // ── Launcher interface: remaining strings ─────────────────────────────────
  All: 'Tout',
  'Apply NV Profile': 'Appliquer le profil NV',
  'Auto-scroll': 'Défilement auto',
  'Bring your story saves over. Your current LarpCeption saves are backed up first, never deleted.':
    'Importe tes sauvegardes. Tes sauvegardes LarpCeption actuelles sont copiées de côté avant, jamais supprimées.',
  'Built-in': 'Intégré',
  Cached: 'En cache',
  'Clear search': 'Effacer la recherche',
  'Coming from LarpCity?': 'Tu viens de LarpCity ?',
  'Connected Controller': 'Manette connectée',
  'Console output filter': 'Filtre de sortie console',
  'Download verified Intel XeSS SR + Frame Gen + XeLL DLLs in one click.':
    'Télécharge les DLL vérifiées Intel XeSS SR + Frame Gen + XeLL en un clic.',
  Downloading: 'Téléchargement',
  Elapsed: 'Temps écoulé',
  Enable: 'Activer',
  'Enable DLSS FG 2×': 'Activer DLSS FG 2×',
  'FSR 2× Frame Generation': 'Génération d’images FSR 2×',
  'Apply FSR 2× Setup': 'Appliquer la config FSR 2×',
  'FSR Quality': 'Qualité FSR',
  'First-time setup': 'Première configuration',
  Folder: 'Dossier',
  'Frame rate': 'Cadence',
  'Frame time': 'Temps d’image',
  'Hash Mismatch': 'Hash non concordant',
  Import: 'Importer',
  'Import local verified files': 'Importer des fichiers locaux vérifiés',
  'Import saves': 'Importer les sauvegardes',
  'Import this': 'Importer celui-ci',
  'In-game scheme.': 'Schéma en jeu.',
  'Initializing…': 'Initialisation…',
  Install: 'Installer',
  'Install DLSS FG + MFG': 'Installer DLSS FG + MFG',
  'Install XeSS': 'Installer XeSS',
  'Install and restart': 'Installer et redémarrer',
  'Install the': 'Installe le',
  'Installing…': 'Installation…',
  'Intel XeSS 3.0.2 Runtime Required': 'Runtime Intel XeSS 3.0.2 requis',
  "Keep GTA VI's own controller scheme on": 'Garder le schéma de manette propre à GTA VI',
  'LarpCity saves': 'Sauvegardes LarpCity',
  Layout: 'Disposition',
  'Live game stats': 'Stats en direct',
  'Match score': 'Score de correspondance',
  Missing: 'Manquant',
  'NVIDIA Driver Shader Profile': 'Profil de shaders du pilote NVIDIA',
  "No save folder found. Point the launcher at the folder that holds the game's":
    'Aucun dossier de sauvegardes trouvé. Indique au launcher le dossier qui contient les',
  'PC checks': 'Vérifications PC',
  Pipelines: 'Pipelines',
  'Preparing Shaders': 'Préparation des shaders',
  'Primary views': 'Vues principales',
  'Process output': 'Sortie du processus',
  Recheck: 'Revérifier',
  Releases: 'Versions',
  'Reload INI': 'Recharger l’INI',
  'Reload controls.ini from disk': 'Recharger controls.ini depuis le disque',
  'Reload settings.ini from disk': 'Recharger settings.ini depuis le disque',
  Rescan: 'Rescanner',
  Reset: 'Réinitialiser',
  Retry: 'Réessayer',
  'Runtime packages': 'Composants',
  'SHA-256 Verified': 'SHA-256 vérifié',
  'Save folders': 'Dossiers de sauvegardes',
  'Saves on this PC': 'Sauvegardes sur ce PC',
  'Saving…': 'Enregistrement…',
  'Scan again': 'Rescanner',
  'Scan for controllers again': 'Rechercher à nouveau les manettes',
  'Select all': 'Tout sélectionner',
  Session: 'Session',
  'Settings categories': 'Catégories de réglages',
  'Shader preparation': 'Préparation des shaders',
  'Shader preparation progress': 'Progression de la préparation des shaders',
  'Show details': 'Voir les détails',
  'Toggle built-in MFG-Unlocker': 'Activer/désactiver MFG-Unlocker intégré',
  "Translate and cache the game's shaders ahead of play":
    'Traduit et met en cache les shaders du jeu avant de jouer',
  Translated: 'Traduit',
  Tuned: 'Réglé',
  'Unlock Native DLSS Frame Generation': 'Débloquer la génération d’images DLSS native',
  'Untested Title Graphics': 'Graphismes du jeu non testés',
  'Window controls': 'Contrôles de la fenêtre',
  'Checking runtimes…': 'Vérification des composants…',
  'Checking.': 'Vérification.',
  'Checking your PC.': 'Vérification de ton PC.',
  'Press Recheck to check your PC.': 'Clique sur Revérifier pour tester ton PC.',
  'All good': 'Tout est bon',
  'Not checked': 'Non vérifié',
  'to look at': 'à vérifier',
  'USB': 'USB',
  Bluetooth: 'Bluetooth',
  'Rescan controllers': 'Rescanner les manettes',
  'No controller detected.': 'Aucune manette détectée.',
  'None detected. Plug a DualSense or DualShock 4 in over USB, or pair it in Windows Bluetooth settings; the engine picks it up as soon as it appears, even mid-game.':
    'Aucune détectée. Branche une DualSense ou une DualShock 4 en USB, ou appaire-la dans les réglages Bluetooth de Windows ; le moteur la prend dès qu’elle apparaît, même en jeu.',
  'Could not load controls.ini.': 'Impossible de charger controls.ini.',

  // ── Rendered DOM pass: labels, hints and engine text the templates build ──
  ' (will be created on edit)': ' (sera créé à la modification)',
  '+ Add': '+ Ajouter',
  '+ Bind': '+ Assigner',
  '-1 Level': '-1 niveau',
  '-2 Levels': '-2 niveaux',
  '1 / Arrow Up': '1 / Flèche haut',
  '1 level down': '1 niveau en moins',
  '2 / Arrow Down': '2 / Flèche bas',
  '2 levels down': '2 niveaux en moins',
  'AMD FSR inserts 1 generated frame (2×) on any GPU.':
    'AMD FSR insère 1 image générée (2×) sur n’importe quelle carte.',
  'Accelerate': 'Accélérer',
  'Accent': 'Accent',
  'Accent Text': 'Texte d’accent',
  'Active': 'Actif',
  'Active · DLSS Frame Gen unlocked for RTX 20/30/40':
    'Actif · Frame Gen DLSS débloquée pour RTX 20/30/40',
  'Aim': 'Viser',
  'Aim sensitivity - / +': 'Sensibilité de visée - / +',
  'Aim-Down-Sights Multiplier': 'Multiplicateur de visée (ADS)',
  'All Runtimes Verified': 'Tous les composants vérifiés',
  'Allow Tearing is on: VSync would override G-SYNC/FreeSync and add a frame of latency.':
    'Le tearing est autorisé : le VSync prendrait le dessus sur G-SYNC/FreeSync et ajouterait une image de latence.',
  'Arc GPUs run XeSS on their own matrix units: sharper than FSR at a similar cost.':
    'Les cartes Arc exécutent XeSS sur leurs propres unités matricielles : plus net que FSR à coût comparable.',
  'At the wheel of a car, a boat or a bike: W/S are gas and brake, the arrow keys lean, and the Horn, Radio and Headlights keys work. F5 toggles it in game.':
    'Au volant d’une voiture, d’un bateau ou d’une moto : W/S sont l’accélérateur et le frein, les flèches font pencher, et les touches Klaxon, Radio et Phares fonctionnent. F5 l’active en jeu.',
  'Auto (0.2)': 'Auto (0,2)',
  'Auto (2.40)': 'Auto (2,40)',
  'Auto · Performance (INT8 2:4)': 'Auto · Performance (INT8 2:4)',
  'Auto · Precision (INT8)': 'Auto · Précision (INT8)',
  'Auto · uses built-in mfg/MFGUnlocker.dll': 'Auto · utilise le mfg/MFGUnlocker.dll intégré',
  'Balanced': 'Équilibré',
  'Base': 'Base',
  'Bind Headlights': 'Assigner les phares',
  'Bind Horn': 'Assigner le klaxon',
  'Bind Radio / Q (context)': 'Assigner Radio / Q (contextuel)',
  'Bind Throttle Down (Num -)': 'Assigner gaz - (Num -)',
  'Bind Throttle Up (Num +)': 'Assigner gaz + (Num +)',
  'Bksp': 'Ret. arr.',
  'Boat jump': 'Saut de bateau',
  'Borderless fills the whole monitor with Direct Flip and instant Alt+Tab (default). Windowed uses a standard movable frame. Alt+Enter toggles anytime.':
    'Sans bordure remplit tout l’écran via Direct Flip et un Alt+Tab instantané (par défaut). Fenêtré utilise un cadre déplaçable classique. Alt+Entrée bascule à tout moment.',
  'Borderless toggle': 'Bascule sans bordure',
  'Brake / reverse': 'Frein / marche arrière',
  'Camera': 'Caméra',
  'Camera and object motion blur.': 'Flou de bougé sur la caméra et les objets.',
  'Camera auto-center': 'Recentrage caméra',
  'Caps': 'Verr. maj',
  'Caps Lock': 'Verr. maj',
  'Caution': 'Attention',
  'Chalk': 'Craie',
  'Change': 'Changer',
  'Changes save automatically': 'Les changements sont enregistrés automatiquement',
  'Character wheel': 'Roue des personnages',
  'Checking your PC…': 'Vérification de ton PC…',
  'Checks your PC for the usual causes of crashes and low FPS, and fixes them in one click.':
    'Analyse ton PC pour les causes habituelles de plantages et de FPS bas, et les corrige en un clic.',
  'Choose Folder': 'Choisir un dossier',
  'Cinematic auto-drive': 'Conduite auto cinématique',
  'Compute a recommendation with Recheck.': 'Lance Revérifier pour obtenir une recommandation.',
  'Configure Data Directory in Settings → Game & Paths to save settings.ini.':
    'Configure le dossier de données dans Réglages → Jeu et dossiers pour enregistrer settings.ini.',
  'Configure larp.exe first to inspect runtimes.':
    'Configure d’abord larp.exe pour inspecter les composants.',
  'Configure larp.exe to set runtime directory':
    'Configure larp.exe pour définir le dossier des composants',
  'Console profile': 'Profil console',
  'Console profile:': 'Profil console :',
  'Console profile: Series S': 'Profil console : Series S',
  'Console profile: Series X': 'Profil console : Series X',
  'Controller scan: no PlayStation controller found.':
    'Analyse des manettes : aucune manette PlayStation détectée.',
  'Controls profile saved': 'Profil de commandes enregistré',
  'Cool neutral dark': 'Sombre neutre et froid',
  'Copied runtime directory path.': 'Chemin du dossier des composants copié.',
  'Core D3D12': 'Cœur D3D12',
  'Crisp studio gray': 'Gris studio net',
  'Cursor lock toggle': 'Bascule verrouillage du curseur',
  'Cycle weapon': 'Changer d’arme',
  'D-Down': 'Croix bas',
  'D-Left': 'Croix gauche',
  'D-Pad Left': 'Croix gauche',
  'D-Pad Right': 'Croix droite',
  'D-Right': 'Croix droite',
  'D-Up': 'Croix haut',
  'DLSS Frame Gen + Reflex': 'Frame Gen DLSS + Reflex',
  'DLSS INT8 Accelerator': 'Accélérateur DLSS INT8',
  'DLSS Quality + DLSS FG 2× + Reflex': 'DLSS Qualité + FG DLSS 2× + Reflex',
  'DLSS Ray Reconstruction': 'Reconstruction de rayons DLSS',
  'DLSS frame generation is the cleanest generator on NVIDIA cards: no FSR artifacts on the HUD and particles.':
    'La génération d’images DLSS est la plus propre sur les cartes NVIDIA : aucun artefact FSR sur l’ATH ni sur les particules.',
  'DLSS sharpening filter: RCAS prevents halos and damps RT grain (default); CAS adds extra micro-contrast pop.':
    'Filtre de netteté DLSS : RCAS évite les halos et atténue le grain du ray tracing (par défaut) ; CAS ajoute du micro-contraste.',
  'DLSS uses NVIDIA Streamline (2×–4×); FSR works on any GPU (2×); XeSS runs at 2× on NVIDIA/AMD and 2×–4× on Intel Arc.':
    'DLSS passe par NVIDIA Streamline (2×–4×) ; FSR fonctionne sur toutes les cartes (2×) ; XeSS tourne en 2× sur NVIDIA/AMD et 2×–4× sur Intel Arc.',
  'Dark volcanic charcoal & orange': 'Charbon volcanique sombre et orange',
  'Deep matte black': 'Noir mat profond',
  'Default (K)': 'Par défaut (K)',
  'Del': 'Suppr',
  'Display brightness curve. Auto matches the console default (2.40).':
    'Courbe de luminosité de l’écran. Auto suit la valeur par défaut console (2,40).',
  'Downloading the new launcher…': 'Téléchargement du nouveau launcher…',
  'Drive-by aim': 'Visée en conduite',
  'Dynamic (game)': 'Dynamique (jeu)',
  'Ember': 'Braise',
  'End': 'Fin',
  'Enter': 'Entrée',
  'Enter / exit': 'Entrer / sortir',
  'Error': 'Erreur',
  'Esc / P': 'Échap / P',
  'Escape': 'Échap',
  'Every LarpCeption and LarpCity save on this PC. Pick the ones to copy into this install.':
    'Toutes les sauvegardes LarpCeption et LarpCity de ce PC. Choisis celles à copier dans cette installation.',
  'Experimental (build 1.0.2.1). Off removes extra dark vignette when aiming or driving fast.':
    'Expérimental (build 1.0.2.1). Désactivé retire la vignette sombre supplémentaire en visée ou à vive allure.',
  'Experimental (partial). Off removes dark top/bottom/side screen gradients; re-enable if blocky artifacts appear.':
    'Expérimental (partiel). Désactivé retire les dégradés sombres en haut, en bas et sur les côtés ; réactive si des artefacts apparaissent.',
  'Experimental. Off keeps distant scenes and backgrounds sharp (applies on next launch).':
    'Expérimental. Désactivé garde nets les décors et arrière-plans lointains (au prochain lancement).',
  'Experimental. Off removes corner darkening; uses translated composite shader on next launch.':
    'Expérimental. Désactivé retire l’assombrissement des coins ; utilise un shader composite traduit au prochain lancement.',
  'Experimental. Off skips heat shimmer distortion in early composite & scattering while keeping sky/atmosphere intact.':
    'Expérimental. Désactivé saute la distorsion de chaleur dans le composite et le scattering initiaux, ciel et atmosphère intacts.',
  'FPS cap': 'Limite de FPS',
  'FSR Frame Generation supports 2× only.': 'La génération d’images FSR ne prend en charge que 2×.',
  'DittoSR Frame Generation supports 2× only.': 'La génération d’images DittoSR ne prend en charge que 2×.',
  'DLSS: NVIDIA (2×–6×, beyond 2× needs RTX 50 or the MFG Unlocker). Skodar: DLSS through Streamline\'s own swap chain (LarpCeption v2), worth a try when DLSS stays off. FSR and DittoSR: any GPU, 2×. MVFG: the layer\'s own, any GPU, up to 6×.':
    'DLSS : NVIDIA (2× à 6× ; au-delà de 2× il faut une RTX 50 ou le MFG Unlocker). Skodar : DLSS via la chaîne d’affichage propre à Streamline (LarpCeption v2), à essayer si la DLSS reste sur off. FSR et DittoSR : toute carte, 2×. MVFG : le générateur du moteur, toute carte, jusqu’à 6×.',
  'FSR Quality + FSR FG 2×': 'FSR Qualité + FG FSR 2×',
  'FSR runs on every card and buys back the frames of a lower internal resolution.':
    'FSR tourne sur toutes les cartes et récupère les images d’une résolution interne plus basse.',
  'File': 'Fichier',
  'Finish setup on the Play page first': 'Termine d’abord la configuration sur la page Jouer',
  'Fire': 'Tirer',
  'Fire from vehicle': 'Tirer depuis un véhicule',
  'First person toggle': 'Bascule première personne',
  'Fix needed': 'Correction nécessaire',
  'Flight mouse option': 'Option souris en vol',
  'Fly With the Mouse': 'Voler à la souris',
  'Focus / special': 'Concentration / spécial',
  'Found automatically when placed beside the launcher':
    'Détecté automatiquement à côté du launcher',
  'Frame generation: 2x': 'Génération d’images : 2x',
  'Frame generator: DLSS': 'Générateur d’images : DLSS',
  'Free up 20+ GB on your Windows drive (or add a pagefile on another SSD) and close browsers/heavy apps.':
    'Libère 20 Go et plus sur ton disque Windows (ou ajoute un fichier d’échange sur un autre SSD) et ferme les navigateurs et applications lourdes.',
  'Gamepad': 'Manette',
  'HDR10 output (BT.2020 PQ). Requires Windows HDR enabled on an HDR display; falls back cleanly to SDR otherwise (applies on next launch).':
    'Sortie HDR10 (BT.2020 PQ). Nécessite le HDR Windows activé sur un écran HDR ; repasse proprement en SDR sinon (au prochain lancement).',
  'HUD placement: screen edges': 'Placement de l’ATH : bords de l’écran',
  'Hairline': 'Filet',
  'Hardware': 'Matériel',
  'High': 'Élevé',
  'High confidence': 'Confiance élevée',
  'Higher quality renders more native pixels; Performance gives more FPS. Native / DLAA renders at full resolution for the best image (Series X only, needs the most VRAM).':
    'Qualité supérieure rend plus de pixels natifs ; Performance donne plus de FPS. Natif / DLAA rend à pleine résolution pour la meilleure image (Series X uniquement, demande le plus de VRAM).',
  'Highest frame rate the game runs at.': 'Fréquence d’images maximale du jeu.',
  'Hold drag key + mouse': 'Maintiens la touche de glisser + la souris',
  'Home': 'Début',
  'How far objects and grass are drawn. Below 100% cuts CPU draw calls in the city; changes apply live.':
    'Distance de dessin des objets et de l’herbe. Sous 100 %, réduit les appels de dessin CPU en ville ; appliqué en direct.',
  'How far the camera turns per mouse count (stock 1.0).':
    'Amplitude de rotation de la caméra par unité de souris (valeur d’origine 1,0).',
  'How many pedestrians spawn. Lower cuts CPU AI and draw load; changes apply live.':
    'Nombre de piétons générés. Plus bas réduit l’IA CPU et le dessin ; appliqué en direct.',
  'How many road and parked vehicles spawn. Lower cuts CPU simulation and draw load; changes apply live.':
    'Nombre de véhicules en circulation et garés. Plus bas réduit la simulation CPU et le dessin ; appliqué en direct.',
  'Import runtime files': 'Importer les composants',
  'Import selected': 'Importer la sélection',
  'In a plane or helicopter cockpit, the mouse flies pitch and roll instead of turning the camera. Needs the aircraft keys bound.':
    'Dans un avion ou un hélicoptère, la souris pilote le tangage et le roulis au lieu de tourner la caméra. Nécessite les touches d’appareil assignées.',
  'Info': 'Info',
  'Ink': 'Encre',
  'Ins': 'Inser',
  'Inserts generated frames between rendered frames for smoother motion (FSR is 2×; XeSS is 2× on NVIDIA/AMD and up to 4× on Intel Arc).':
    'Insère des images générées entre les images rendues pour un mouvement plus fluide (FSR : 2× ; XeSS : 2× sur NVIDIA/AMD et jusqu’à 4× sur Intel Arc).',
  'Inserts generated frames between rendered ones.':
    'Insère des images générées entre les images rendues.',
  'Installed': 'Installé',
  'Installed and verified DLSS Frame Gen + MFG-Unlocker runtimes.':
    'Composants Frame Gen DLSS + MFG-Unlocker installés et vérifiés.',
  'Installed but turned off': 'Installé mais désactivé',
  'Installing runtimes…': 'Installation des composants…',
  'Intel XeSS Frame Generation runs at 2× on NVIDIA/AMD GPUs (3×/4× require Intel Arc).':
    'La génération d’images Intel XeSS tourne en 2× sur GPU NVIDIA/AMD (3×/4× requièrent Intel Arc).',
  'Intel XeSS runs at 2× on NVIDIA/AMD (3×/4× require Intel Arc).':
    'Intel XeSS tourne en 2× sur NVIDIA/AMD (3×/4× requièrent Intel Arc).',
  'Interact': 'Interagir',
  'Invalid path': 'Chemin invalide',
  'Invert Weapon Wheel Scroll': 'Inverser le défilement de la roue d’armes',
  'Invert Y-Axis': 'Inverser l’axe Y',
  'Keybind removed': 'Raccourci supprimé',
  'Keybind saved': 'Raccourci enregistré',
  'Keybinds reset': 'Raccourcis réinitialisés',
  'Keyboard': 'Clavier',
  'Keyboard & Mouse': 'Clavier et souris',
  'Keyboard Driving': 'Conduite au clavier',
  'LOD & Streaming': 'LOD et streaming',
  'LS Down': 'Stick G bas',
  'LS Left': 'Stick G gauche',
  'LS Right': 'Stick G droite',
  'LS Up': 'Stick G haut',
  'LS drag': 'Glisser stick G',
  'Landing gear': 'Train d’atterrissage',
  'Larp settings': 'Réglages Larp',
  'LarpCeption could not be checked': 'LarpCeption n’a pas pu être vérifié',
  'Last run failed': 'Dernier lancement échoué',
  'Lazy pipelines: On': 'Pipelines différées : activé',
  'Left Click Punches Unarmed': 'Clic gauche frappe à mains nues',
  'Left mouse / X': 'Souris gauche / X',
  'Lighting & Global Illumination': 'Éclairage et illumination globale',
  'Look behind': 'Regarder derrière',
  'Look speed while aiming a weapon. 1.0 leaves it unchanged.':
    'Vitesse de visée avec une arme. 1,0 la laisse inchangée.',
  'Looking for LarpCity saves…': 'Recherche des sauvegardes LarpCity…',
  'Looking through AppData, Documents, Desktop and Downloads…':
    'Analyse de AppData, Documents, Bureau et Téléchargements…',
  'Low': 'Bas',
  'Lowering texture detail saves VRAM on 8 GB GPUs.':
    'Baisser le détail des textures économise la VRAM sur les GPU 8 Go.',
  'MFG-Unlocker v1.7.3 verified — unlocks native DLSS Frame Gen (2×–4×) on RTX 20/30/40.':
    'MFG-Unlocker v1.7.3 vérifié — débloque la Frame Gen DLSS native (2×–4×) sur RTX 20/30/40.',
  'MFG-Unlocker: On': 'MFG-Unlocker : activé',
  'Measured guess': 'Estimation mesurée',
  'Medium': 'Moyen',
  'Melee': 'Corps à corps',
  'Menu': 'Menu',
  'Mouse Look Sensitivity': 'Sensibilité de la souris',
  'Mouse counts from the centre to a full stick for the puzzle drag keys.':
    'Unités de souris du centre à un stick complet pour les touches de glisser d’énigme.',
  'Mouse flight': 'Vol à la souris',
  'Muted Text': 'Texte atténué',
  'NV Profile…': 'Profil NV…',
  'NVIDIA Reflex: On': 'NVIDIA Reflex : activé',
  'Native / DLAA (Experimental)': 'Natif / DLAA (expérimental)',
  'No GPU reported': 'Aucun GPU détecté',
  'No LarpCity saves found automatically. Pick the LarpCity folder (the one with larp.exe or its data folder).':
    'Aucune sauvegarde LarpCity trouvée automatiquement. Choisis le dossier LarpCity (celui qui contient larp.exe ou son dossier data).',
  'Nose down / up': 'Piquer / cabrer',
  'Not configured': 'Non configuré',
  'Not scanned': 'Non analysé',
  'Not set': 'Non défini',
  'Nothing to fix': 'Rien à corriger',
  'Num *': 'Num *',
  'Num +': 'Num +',
  'Num -': 'Num -',
  'Num .': 'Num .',
  'Num /': 'Num /',
  'Num Ent': 'Num Entrée',
  'Off (Stock FP16)': 'Désactivé (FP16 d’origine)',
  'On a 21:9 or 32:9 screen a centred HUD leaves empty bands either side of the radar and the meters; screen edges puts them at the corners.':
    'Sur un écran 21:9 ou 32:9, un ATH centré laisse des bandes vides de chaque côté du radar et des jauges ; bords de l’écran les place dans les coins.',
  'On foot and unarmed, the left mouse button also throws a punch. Never with a weapon out.':
    'À pied et sans arme, le clic gauche donne aussi un coup de poing. Jamais avec une arme sortie.',
  'On-foot mode toggle': 'Bascule mode à pied',
  'On: the camera stays where you leave it. Off: it swings back on its own. F8 cycles it in game.':
    'Activé : la caméra reste où tu la laisses. Désactivé : elle revient seule. F8 fait défiler les modes en jeu.',
  'Only used with DLSS Frame Generation.': 'Utilisé seulement avec la Frame Gen DLSS.',
  'Only when Upscaler is enabled.': 'Seulement quand la mise à l’échelle est activée.',
  'This LarpCeption build has no game-language switch: the game uses the Windows display language.':
    'Cette version de LarpCeption ne sait pas changer la langue du jeu : le jeu suit la langue d’affichage de Windows.',
  'Not supported by the installed LarpCeption build: the engine ignores this option.':
    'Pas pris en charge par la version de LarpCeption installée : le moteur ignore ce réglage.',
  'Only when Upscaler is set to DLSS or Auto (FSR/XeSS handle sharpening).':
    'Seulement quand la mise à l’échelle est sur DLSS ou Auto (FSR/XeSS gèrent la netteté).',
  'Only when Upscaler is set to DLSS or Auto.':
    'Seulement quand la mise à l’échelle est sur DLSS ou Auto.',
  'Open Graphics Settings': 'Ouvrir les réglages graphiques',
  'Open PC Setup': 'Ouvrir la configuration PC',
  'Optimizations': 'Optimisations',
  'Optional': 'Facultatif',
  'Output display resolution. 3440×1440 and 5120×1440 are presented with LarpCeption\'s own ultrawide output mode; any other size is scaled to the monitor. HUD placement in Picture decides whether the HUD stays centred or reaches the screen edges.':
    'Résolution de sortie. 3440×1440 et 5120×1440 passent par le mode ultrawide propre à LarpCeption ; toute autre taille est mise à l’échelle de l’écran. Le placement de l’ATH dans Image décide s’il reste centré ou atteint les bords.',
  'Panel': 'Panneau',
  'Paper': 'Papier',
  'Perf': 'Perf',
  'Performance overlay': 'Superposition des performances',
  'PgDn': 'Pg. suiv',
  'PgUp': 'Pg. préc',
  'Phone': 'Téléphone',
  'Pick Yasmani.exe in Settings → Game & Paths to enable.':
    'Choisis Yasmani.exe dans Réglages → Jeu et dossiers pour l’activer.',
  'PlayStation': 'PlayStation',
  'Post-upscale sharpening strength (HDR-safe AMD RCAS/CAS for DLSS, built-in RCAS for FSR).':
    'Force de netteté après mise à l’échelle (RCAS/CAS AMD compatible HDR pour DLSS, RCAS intégré pour FSR).',
  'Preparing update…': 'Préparation de la mise à jour…',
  'Preset L · Performance (INT8 2:4)': 'Preset L · Performance (INT8 2:4)',
  'Preset L · Precision (INT8)': 'Preset L · Précision (INT8)',
  'Preset M · Performance (INT8 2:4)': 'Preset M · Performance (INT8 2:4)',
  'Preset M · Precision (INT8)': 'Preset M · Précision (INT8)',
  'Press Scan to look for saves.': 'Clique sur Analyser pour chercher des sauvegardes.',
  'PrtSc': 'Impr. écran',
  'Pure high-contrast B&W': 'Noir et blanc pur à fort contraste',
  'Puzzle Drag Range': 'Plage de glisser d’énigme',
  'Puzzle drag': 'Glisser d’énigme',
  'Q (context)': 'Q (contextuel)',
  'Quality': 'Qualité',
  'Quality renders at two thirds of the output size: the usual sweet spot between sharpness and frame rate.':
    'Qualité rend aux deux tiers de la taille de sortie : le compromis habituel entre netteté et fluidité.',
  'RTX 20/30 INT8 Acceleration': 'Accélération INT8 RTX 20/30',
  'RTX 20/30/40 DLSS FG Unlocker': 'Débloqueur DLSS FG RTX 20/30/40',
  'RTX Ray Reconstruction': 'Reconstruction de rayons RTX',
  'RTX Upscaling': 'Mise à l’échelle RTX',
  'Radio / vehicle menu': 'Radio / menu véhicule',
  'Ray tracing:': 'Ray tracing :',
  'Reading your display and graphics card…': 'Lecture de l’écran et de la carte graphique…',
  'Ready': 'Prêt',
  'Ready / OK': 'Prêt / OK',
  'Ready · unlocks DLSS Frame Gen (2×–4×) on RTX 20/30/40':
    'Prêt · débloque la Frame Gen DLSS (2×–4×) sur RTX 20/30/40',
  'Recommended': 'Recommandé',
  'Recommended fixes applied.': 'Corrections recommandées appliquées.',
  'Recommended fixes applied. Restart Windows so the pagefile / GPU scheduling changes take effect.':
    'Corrections recommandées appliquées. Redémarre Windows pour que le fichier d’échange et la planification GPU prennent effet.',
  'Recommended settings applied.': 'Réglages recommandés appliqués.',
  'Reduces input latency, especially helpful with DLSS Frame Generation.':
    'Réduit la latence d’entrée, surtout utile avec la Frame Gen DLSS.',
  'Reloaded controls.ini from disk.': 'controls.ini rechargé depuis le disque.',
  'Reloaded settings.ini from disk.': 'settings.ini rechargé depuis le disque.',
  'Render at a lower internal resolution and reconstruct cleanly with DLSS, FSR, or XeSS.':
    'Rend à une résolution interne plus basse et reconstruit proprement avec DLSS, FSR ou XeSS.',
  'Repair': 'Réparer',
  'Replaces built-in spatial RT denoisers with NVIDIA DLSS Ray Reconstruction (Preset F). Requires nvngx_dlssd.dll in Runtimes.':
    'Remplace les débruiteurs RT spatiaux intégrés par la reconstruction de rayons DLSS de NVIDIA (Preset F). Nécessite nvngx_dlssd.dll dans les composants.',
  'Requires NVIDIA Streamline + MFG-Unlocker runtimes to unlock DLSS Frame Gen on RTX 20/30/40.':
    'Nécessite les composants NVIDIA Streamline + MFG-Unlocker pour débloquer la Frame Gen DLSS sur RTX 20/30/40.',
  'Reset Default': 'Valeur par défaut',
  'Reset Overrides': 'Réinitialiser les remplacements',
  'Resolution:': 'Résolution :',
  'Restore': 'Restaurer',
  'Reverse': 'Inverser',
  'Reverses which way the scroll wheel cycles the wheel.':
    'Inverse le sens dans lequel la molette fait défiler la roue.',
  'Right mouse': 'Souris droite',
  'Right mouse / Z': 'Souris droite / Z',
  'Rigid Wall': 'Paroi rigide',
  'Roll left / right': 'Roulis gauche / droite',
  'Runtime files': 'Fichiers de composants',
  'Runtime installation complete.': 'Installation des composants terminée.',
  'S / Right mouse': 'S / Souris droite',
  'Saved': 'Enregistré',
  'Saves': 'Sauvegardes',
  'Scanning game shader archives (~1–2 min on first pass)…':
    'Analyse des archives de shaders du jeu (~1–2 min au premier passage)…',
  'ScrLk': 'Arr. déf.',
  'Select a folder with LarpCeption saves':
    'Choisir un dossier contenant des sauvegardes LarpCeption',
  'Select your LarpCity folder': 'Choisis ton dossier LarpCity',
  'Set Pagefile to System Managed': 'Fichier d’échange géré par le système',
  'Set the Data Directory first, that is where the saves go.':
    'Définis d’abord le dossier de données, c’est là que vont les sauvegardes.',
  'Setup': 'Configuration',
  'Setup required': 'Configuration requise',
  'Shadows & Ray Tracing': 'Ombres et ray tracing',
  'Shift': 'Maj',
  'Signed runtimes & MFG-Unlocker': 'Composants signés et MFG-Unlocker',
  'Slow Walk Scale': 'Échelle de marche lente',
  'Some fixes ask for administrator approval once.':
    'Certaines corrections demandent une autorisation administrateur une fois.',
  'Space': 'Espace',
  'Space (Num 0)': 'Espace (Num 0)',
  'Space (X)': 'Espace (X)',
  'Space (context)': 'Espace (contextuel)',
  'Starting install…': 'Démarrage de l’installation…',
  'Starts Yasmani.exe with the game; F4 opens it in game.':
    'Lance Yasmani.exe avec le jeu ; F4 l’ouvre en jeu.',
  'Starts each frame as late as the card allows, cutting input latency by 10 to 30 ms for almost no cost.':
    'Démarre chaque image aussi tard que la carte le permet, réduisant la latence d’entrée de 10 à 30 ms presque gratuites.',
  'Steer': 'Diriger',
  'Stick length while the Slow Walk key is held (stock 0.4).':
    'Course du stick quand la touche Marche lente est maintenue (0,4 d’origine).',
  'Stop LarpCeption before installing it.': 'Arrête LarpCeption avant de l’installer.',
  'Stop LarpCeption before updating the launcher.':
    'Arrête LarpCeption avant de mettre à jour le launcher.',
  'Streamline and the MFG-Unlocker are installed: 2x doubles the displayed frames on top of DLSS for a small latency cost.':
    'Streamline et le MFG-Unlocker sont installés : 2x double les images affichées en plus du DLSS pour un léger coût de latence.',
  'Strong Border': 'Bordure forte',
  'Subrender workers: 8': 'Workers de sous-rendu : 8',
  'Subtle Text': 'Texte discret',
  'Surface': 'Surface',
  'Surface Hover': 'Surface au survol',
  'Swaps up and down for mouse look.': 'Inverse le haut et le bas à la souris.',
  'Synced with settings.ini and the launcher config. Changes save automatically and apply the next time the game starts.':
    'Synchronisé avec settings.ini et la config du launcher. Les changements sont enregistrés automatiquement et s’appliquent au prochain démarrage du jeu.',
  'Tab': 'Tab',
  'Target frame-rate cap. Leave Auto or pick 60 for smooth pacing.':
    'Plafond d’images. Laisse Auto ou choisis 60 pour un rythme régulier.',
  'Text': 'Texte',
  'Texture detail: 2 levels down': 'Détail des textures : 2 niveaux en moins',
  'Texture detail: Full': 'Détail des textures : complet',
  'Texture detail: 1 level down': 'Détail des textures : 1 niveau en moins',
  'At {0} GB, Series X at this resolution fills the card\'s memory until the game crashes. One level down frees about a gigabyte with almost no visible difference.':
    'Avec {0} Go, le profil Series X à cette résolution remplit la mémoire de la carte jusqu’au crash du jeu. Un niveau en moins libère environ un gigaoctet, sans différence visible ou presque.',
  'The launcher restarted on the new version.': 'Le launcher a redémarré sur la nouvelle version.',
  'Throttle': 'Gaz',
  'Throttle down / descend': 'Gaz - / descendre',
  'Throttle up / climb': 'Gaz + / monter',
  'Turn on Frame Generation above to choose DLSS, FSR, or XeSS.':
    'Active la génération d’images ci-dessus pour choisir DLSS, FSR ou XeSS.',
  'Turn on Frame Generation above to use MFG-Unlocker.':
    'Active la génération d’images ci-dessus pour utiliser MFG-Unlocker.',
  'Turn on Upscaler Sharpening above to choose RCAS or CAS.':
    'Active la netteté de mise à l’échelle ci-dessus pour choisir RCAS ou CAS.',
  'Two steps: point LarpCeption at the game and at larp.exe. Everything else is set up for you.':
    'Deux étapes : indique le jeu et larp.exe à LarpCeption. Le reste est configuré pour toi.',
  'Ultra': 'Ultra',
  'Ultra Perf': 'Ultra perf',
  'Ultra Quality (Experimental)': 'Ultra qualité (expérimental)',
  'Ultrawide: On': 'Ultrawide : activé',
  'Universal FSR': 'FSR universel',
  'Updating the launcher…': 'Mise à jour du launcher…',
  'Upscaler Mode (Native is Series X only)':
    'Mode de mise à l’échelle (Natif réservé à la Series X)',
  'Upscaler mode: Quality': 'Mode de mise à l’échelle : Qualité',
  'Upscaler: DLSS': 'Mise à l’échelle : DLSS',
  'Upscaler: FSR': 'Mise à l’échelle : FSR',
  'Upscaler: XeSS': 'Mise à l’échelle : XeSS',
  'VSync: Off (VRR)': 'VSync : désactivé (VRR)',
  'Vehicle Camera Auto-Center': 'Recentrage caméra véhicule',
  'Verified': 'Vérifié',
  'Verified and imported runtime files.': 'Composants vérifiés et importés.',
  'Verifying local runtime SHA-256 digests…':
    'Vérification des empreintes SHA-256 des composants locaux…',
  'Vibration (PS5)': 'Vibration (PS5)',
  'View': 'Vue',
  'Wait for runtime installation to finish before installing LarpCeption.':
    'Attends la fin de l’installation des composants avant d’installer LarpCeption.',
  'Warm editorial white': 'Blanc éditorial chaud',
  'Water & Reflections': 'Eau et reflets',
  'Which Xbox the game runs as. Series S asks less of the GPU.':
    'Quelle Xbox le jeu simule. La Series S demande moins au GPU.',
  'Window & Input': 'Fenêtre et entrées',
  'World, Vehicles & Peds': 'Monde, véhicules et piétons',
  'Xbox': 'Xbox',
  'Yasmani menu': 'Menu Yasmani',
  'Yaw left / right': 'Lacet gauche / droite',
  'Your NVIDIA card runs DLSS: the same picture at a lower internal resolution, usually 25 to 45% more frames.':
    'Ta carte NVIDIA fait tourner DLSS : la même image à une résolution interne plus basse, souvent 25 à 45 % d’images en plus.',
  'Zinc': 'Zinc',
  'asks for admin': 'demande l’admin',
  'close browsers and overlays (Discord, GeForce Experience, RivaTuner)':
    'ferme les navigateurs et les overlays (Discord, GeForce Experience, RivaTuner)',
  'engine performance tuning': 'réglage des performances du moteur',
  'fix is': 'la correction est',
  'fixes are': 'les corrections sont',
  'lower Texture Detail (-1 or -2)': 'baisse le détail des textures (-1 ou -2)',
  'lower Upscaler Mode to Balanced or Performance':
    'passe la mise à l’échelle en Équilibré ou Performance',
  'needs a restart': 'nécessite un redémarrage',
  'no LarpCeption release for this PC': 'aucune version de LarpCeption pour ce PC',
  'overrides entitlements mfg unlocker': 'remplace les droits mfg unlocker',
  'runtime folder': 'dossier des composants',
  's own release, checked beside LarpCeption': 'sa propre version, vérifiée à côté de LarpCeption',
  's own traditional action-game keys, with no key bound twice. Modern PC keeps the engine':
    'ses propres touches d’action classiques, sans touche assignée deux fois. PC moderne garde celles du moteur',
  'screen edges': 'bords de l’écran',
  'shader replacements folder override': 'dossier de remplacement des shaders forcé',
  'this PC': 'ce PC',
  'try Frame Generation Off': 'essaie en désactivant la génération d’images',
  'try Series S profile to cut VRAM usage': 'essaie le profil Series S pour réduire la VRAM',
  'ultra performance': 'ultra performance',
  'ultra quality': 'ultra qualité',
  'unknown date': 'date inconnue',
  'untested engine graphics': 'graphismes du moteur non testés',
  '(Pause → Settings → Controls). The launcher maps your keys onto that scheme, so the on-screen prompts and the actual effects match.':
    '(Pause → Réglages → Commandes). Le launcher mappe tes touches sur ce schéma, pour que les prompts à l’écran et les effets réels concordent.',
  'Back to the recommended Classic PC layout': 'Revenir à la disposition PC classique recommandée',
  'Both layers run at once in Auto: the keyboard/mouse bindings above and the controller\'s own scheme. The engine reads PlayStation pads straight from HID, so no Steam Input or DS4Windows remapper is needed.':
    'Les deux couches tournent ensemble en Auto : les touches clavier/souris ci-dessus et le schéma propre à la manette. Le moteur lit les manettes PlayStation directement en HID, sans Steam Input ni DS4Windows.',
  'Classic PC is the recommended layout: the engine\'s own traditional action-game keys, with no key bound twice. Modern PC keeps the engine\'s stock defaults. AZERTY (ZQSD) is that same Classic PC layout written with French key caps, so forward stays under the same finger — the launcher picks it by itself on a French keyboard. Editing any key turns the profile into Custom.':
    'PC classique est la disposition recommandée : les touches d’action classiques du moteur, sans touche assignée deux fois. PC moderne garde les valeurs d’origine du moteur. AZERTY (ZQSD) est cette même disposition PC classique écrite avec les touches françaises, pour que l’avant reste sous le même doigt — le launcher la choisit seul sur un clavier français. Modifier une touche fait passer le profil en Personnalisé.',
  'Click any binding to rebind with keyboard, mouse buttons (LMB–MB5), or scroll wheel. Esc cancels capture. Keys are stored as the character your layout types, so AZERTY, QWERTZ and Dvorak all work.':
    'Clique sur une touche pour la réassigner au clavier, aux boutons de la souris (clic gauche–MB5) ou à la molette. Échap annule la capture. Les touches sont stockées comme le caractère que tape ta disposition, donc AZERTY, QWERTZ et Dvorak fonctionnent.',
  'Controllers — Keyboard, Mouse, PS5 & PS4': 'Manettes — clavier, souris, PS5 et PS4',
  'Controllers — Keyboard, Mouse, PS5 &amp; PS4': 'Manettes — clavier, souris, PS5 et PS4',
  'DualSense: adaptive L2/R2 triggers, haptic feedback over USB, light bar, PS5 rumble curve. DualShock 4: rumble and light bar only — it has no adaptive trigger motors, so the trigger rows above do nothing on it. Everything here applies on the next launch.':
    'DualSense : gâchettes L2/R2 adaptatives, retour haptique en USB, barre lumineuse, courbe de vibration PS5. DualShock 4 : vibration et barre lumineuse seulement — pas de moteurs de gâchette, donc les lignes de gâchette ci-dessus ne font rien dessus. Tout ceci s’applique au prochain lancement.',
  'Mouse & Aim': 'Souris et visée',
  'Mouse &amp; Aim': 'Souris et visée',
  'Vehicle & Aircraft': 'Véhicules et aéronefs',
  'Vehicle &amp; Aircraft': 'Véhicules et aéronefs',
  ' first, never deleted.': ' avant tout, jamais supprimées.',
  'Every LarpCeption or LarpCity build on this PC: AppData, Documents, Desktop, Downloads, and the folder you pick. Importing copies the saves here; your current ones are moved to':
    'Chaque installation LarpCeption ou LarpCity de ce PC : AppData, Documents, Bureau, Téléchargements et le dossier que tu choisis. L’importation copie les sauvegardes ici ; les tiennes sont d’abord déplacées dans',
  'Import this one': 'Importer celui-ci',
  '{0} MB in total': '{0} MB au total',
  '{0} folders · {1} slots': '{0} dossiers · {1} emplacements',
  '{0} save': '{0} sauvegarde',
  '{0} save · {1} profile · {2} MB · newest {3}':
    '{0} sauvegarde · {1} profil · {2} MB · plus récente {3}',
  '{0} save · {1} profiles · {2} MB · newest {3}':
    '{0} sauvegarde · {1} profils · {2} MB · plus récente {3}',
  '{0} saves': '{0} sauvegardes',
  '{0} saves · {1} profile · {2} MB · newest {3}':
    '{0} sauvegardes · {1} profil · {2} MB · plus récente {3}',
  '{0} saves · {1} profiles · {2} MB · newest {3}':
    '{0} sauvegardes · {1} profils · {2} MB · plus récente {3}',
  'Copy the runtime folder path': 'Copier le chemin du dossier du composant',
  'DLSS Ray Reconstruction denoiser (nvngx_dlssd.dll) for GeForce RTX.':
    'Débruitage par reconstruction de rayons DLSS (nvngx_dlssd.dll) pour GeForce RTX.',
  'DLSS upscaling for GeForce RTX.': 'Mise à l’échelle DLSS pour GeForce RTX.',
  'FSR upscaling and universal 2× frame generation for any Direct3D 12 GPU.':
    'Mise à l’échelle FSR et génération d’images 2× universelle pour tout GPU Direct3D 12.',
  'Hardware INT8 Tensor Core acceleration for DLSS SR & Ray Reconstruction on GeForce RTX 20/30 (sdli1995/dlssg_for_sm86).':
    'Accélération matérielle INT8 des Tensor Cores pour DLSS SR et la reconstruction de rayons sur GeForce RTX 20/30 (sdli1995/dlssg_for_sm86).',
  'Microsoft’s Direct3D 12 runtime.': 'Le runtime Direct3D 12 de Microsoft.',
  'Native DLSS frame generation and Reflex (RTX 40/50 native; RTX 20/30 with MFG-Unlocker).':
    'Génération d’images DLSS native et Reflex (native sur RTX 40/50 ; RTX 20/30 avec MFG-Unlocker).',
  'Open folder': 'Ouvrir le dossier',
  'Unlocks native Streamline DLSS Frame Generation (2×–4×) on GeForce RTX 20/30/40 series (dashdogy/MFG-Unlocker).':
    'Débloque la génération d’images DLSS Streamline native (2×–4×) sur GeForce RTX 20/30/40 (dashdogy/MFG-Unlocker).',
  'Verified Runtimes & MFG-Unlocker': 'Composants vérifiés et MFG-Unlocker',
  'Window and controller support.': 'Prise en charge des fenêtres et des manettes.',
  'XeSS Super Resolution and Frame Generation + XeLL (2× on NVIDIA/AMD, 2×–4× on Intel Arc).':
    'XeSS Super Resolution et génération d’images + XeLL (2× sur NVIDIA/AMD, 2×–4× sur Intel Arc).',
  '{0} Verified': '{0} vérifiés',
  'Clear console': 'Effacer la console',
  'Console output': 'Sortie de la console',
  'No output yet. Launch the game or prepare shaders to stream live logs.':
    'Aucune sortie pour l’instant. Lance le jeu ou prépare les shaders pour voir les logs en direct.',
  'Open log folder': 'Ouvrir le dossier des logs',
  '{0} lines captured': '{0} lignes capturées',
  'Apply NVIDIA profile': 'Appliquer le profil NVIDIA',
  'Apply recommended': 'Appliquer la recommandation',
  'Clean ({0} LarpCeption shader files, no foreign shader packs).':
    'Propre ({0} shaders LarpCeption, aucun pack étranger).',
  'Controller remappers': 'Remappeurs de manettes',
  'Could not be checked.': 'N’a pas pu être vérifié.',
  'Could not be read.': 'N’a pas pu être lu.',
  'Custom and small (up to {0} GB; commit limit ~{1} GB). The game and shader compiler can crash with os error 1455 / 0xC0000409 when commit runs out.':
    'Personnalisé et petit (jusqu’à {0} GB ; limite de validation ~{1} GB). Le jeu et le compilateur de shaders peuvent planter avec l’erreur 1455 / 0xC0000409 quand la mémoire validée manque.',
  'Custom, up to {0} GB.': 'Personnalisé, jusqu’à {0} GB.',
  'Found {0} foreign file(s) in shader-replace (Victory / ReVictory shader pack detected via .shader-pack-version). Foreign shader packs use a different layout and cause missing pipelines / a black 3D world.':
    '{0} fichiers étrangers dans shader-replace (pack Victory / ReVictory détecté via .shader-pack-version). Ces packs utilisent une autre disposition et provoquent des pipelines manquants / un monde 3D noir.',
  'Found {0} unrecognized extra file(s) in shader-replace. Clean them so only LarpCeption\'s shipped shaders remain.':
    '{0} fichiers en trop non reconnus dans shader-replace. Nettoie-les pour ne garder que les shaders fournis par LarpCeption.',
  'Found {0} unrecognized file(s) in shader-replace ({1} foreign .dxil). Mixing shader packs from other forks (Victory, LarpCity, etc.) causes missing pipelines and a black 3D world.':
    '{0} fichiers non reconnus dans shader-replace ({1} .dxil étrangers). Mélanger des packs d’autres forks (Victory, LarpCity, etc.) provoque des pipelines manquants et un monde 3D noir.',
  'GPU used by larp.exe': 'GPU utilisé par larp.exe',
  'Game files': 'Fichiers du jeu',
  'Graphics card': 'Carte graphique',
  'Hardware-accelerated GPU scheduling': 'Planification GPU accélérée par le matériel',
  'Frame generation (MFG Unlocker)': 'Génération d’images (MFG Unlocker)',
  'Key conflicts': 'Conflits de touches',
  'Streaming budget: {0} MB (yours).': 'Budget de streaming : {0} Mo (le tien).',
  'Caps texture and geometry streaming memory requested by the title. Empty: the game\'s own. Series S never goes under 3977 MB (lower crashes the title).':
    'Plafonne la mémoire de streaming des textures et de la géométrie. Vide : celle du jeu. La Series S ne descend jamais sous 3977 Mo (en dessous, le jeu plante).',
  'Graphics driver updated ({0} → {1}): the shaders prepared for the old driver no longer apply. Prepare them again before playing to avoid stutter.':
    'Pilote graphique mis à jour ({0} → {1}) : les shaders préparés pour l’ancien pilote ne servent plus. Prépare-les à nouveau avant de jouer pour éviter les saccades.',
  'Your last game ran at {0} fps before frame generation: too low, generated frames add lag without making it smooth. Aim for 40 or more.': 'Ta dernière partie tournait à {0} images/s avant la génération d’images : trop bas, les images générées ajoutent du retard sans rendre le jeu fluide. Vise 40 ou plus.',
  'Turn frame generation off': 'Couper la génération d’images',
  'Your last game ran at {0} fps: just under the game’s 60. Frame generation ×2 closes the gap.': 'Ta dernière partie tournait à {0} images/s : juste sous les 60 du jeu. La génération d’images ×2 comble l’écart.',
  'Turn on ×2': 'Activer ×2',
  'No upscaler at this size, and your last game ran at {0} fps. Upscaling renders fewer pixels for almost the same picture.': 'Pas de mise à l’échelle à cette taille, et ta dernière partie tournait à {0} images/s. La mise à l’échelle calcule moins de pixels pour une image presque identique.',
  'Last game: {0} fps before frame generation': 'Dernière partie : {0} images/s avant génération',
  'Performance': 'Performance',
  'Profile': 'Profil',
  'Fix': 'Corriger',
  'Video memory': 'Mémoire vidéo',
  'Picture': 'Image',
  'Controller': 'Manette',
  'GB': 'Go',
  'Overview': 'Vue d’ensemble',
  'Textures two levels down and the upscaler on Performance: the most headroom for frame generation.': 'Textures deux niveaux plus bas et mise à l’échelle en Performance : la plus grande marge pour la génération d’images.',
  'Textures one level down and the upscaler on Balanced: sharp, and well inside a 12 GB card at 1440p.': 'Textures un niveau plus bas et mise à l’échelle Équilibrée : net, et bien dans les limites d’une carte de 12 Go en 1440p.',
  'Full textures and the upscaler on Quality: the best picture, and the most video memory.': 'Textures complètes et mise à l’échelle en Qualité : la plus belle image, et le plus de mémoire vidéo.',
  'Your own mix of settings. Pick a profile to reset them in one click.': 'Ton propre mélange de réglages. Choisis un profil pour tout remettre d’un clic.',
  'Frame generation off': 'Génération d’images coupée',
  'Frame generation blocked': 'Génération d’images bloquée',
  'Keyboard and mouse': 'Clavier et souris',
  '{0} key conflicts': '{0} conflit(s) de touches',
  'No key conflict': 'Touches sans conflit',
  'Frame generation is on but the upscaler is off: it never starts with the game’s own upscaling.': 'La génération d’images est activée mais la mise à l’échelle est coupée : elle ne démarre jamais avec la mise à l’échelle d’origine du jeu.',
  'Your last game crashed with the video memory almost full ({0} %). A lighter profile leaves the card room.': 'Ta dernière partie a planté avec la mémoire vidéo presque pleine ({0} %). Un profil plus léger laisse de la marge à la carte.',
  'Your last game filled {0} % of the video memory. A lighter profile avoids a crash.': 'Ta dernière partie a rempli {0} % de la mémoire vidéo. Un profil plus léger évite le crash.',
  'Switch to Performance': 'Passer en Performance',
  'Switch to Balanced': 'Passer en Équilibré',
  'Your last game ended on a crash.': 'Ta dernière partie s’est terminée par un crash.',
  'Some keys do two things at once in game.': 'Certaines touches font deux choses à la fois en jeu.',
  'Open controls': 'Ouvrir les commandes',
  'Everything is ready': 'Tout est prêt',
  'Ready, with one thing to look at': 'Prêt, avec une chose à regarder',
  'Something will get in the way': 'Quelque chose va gêner',
  'Peak of your last game. {0} GB to spare.': 'Pic de ta dernière partie. Il reste {0} Go de marge.',
  'Peak of your last game: too close to the limit, the game can crash in town.': 'Pic de ta dernière partie : trop près de la limite, le jeu peut planter en ville.',
  'Play once and the launcher shows how much of it the game really uses.': 'Joue une fois et le launcher montrera combien le jeu en utilise vraiment.',
  'Upscaler Auto': 'Mise à l’échelle auto',
  'No upscaler': 'Sans mise à l’échelle',
  'frame generation': 'génération d’images',
  'no frame generation': 'sans génération d’images',
  'PlayStation reader (HID)': 'Lecteur PlayStation (HID)',
  'Auto reader (SDL3)': 'Lecteur auto (SDL3)',
  'adaptive triggers on': 'gâchettes adaptatives activées',
  'adaptive triggers off': 'gâchettes adaptatives coupées',
  'No PlayStation controller found. Xbox pads work as they are.': 'Aucune manette PlayStation trouvée. Les manettes Xbox marchent telles quelles.',
  'Any resolution and aspect (21:9, 32:9, 16:10…) with FOV and HUD scaling (outcome/VI-Ultrawide, as VODKA ships it). Used when Ultrawide is on and the screen is not 16:9.':
    'Toutes les résolutions et formats (21:9, 32:9, 16:10…) avec champ de vision et HUD adaptés (outcome/VI-Ultrawide, comme dans VODKA). Utilisé quand Ultrawide est activé et que l’écran n’est pas en 16:9.',
  'Fills a screen that is not 16:9 (21:9, 32:9, 16:10…). With VI-Ultrawide installed (Runtimes) and Resolution on Native, any size works, with the field of view and the HUD scaled to it, as in VODKA. Without it, only 3440×1440 and 5120×1440, LarpCeption\'s own output sizes (pair them with HUD placement = screen edges).':
    'Remplit un écran qui n’est pas en 16:9 (21:9, 32:9, 16:10…). Avec VI-Ultrawide installé (Composants) et la résolution sur Native, toutes les tailles marchent, avec le champ de vision et le HUD adaptés, comme dans VODKA. Sans lui, seulement 3440×1440 et 5120×1440, les tailles natives de LarpCeption (avec Placement du HUD = bords de l’écran).',
  'VI-Ultrawide will run the game at your screen\'s size ({0}), with the field of view and the HUD scaled to it.':
    'VI-Ultrawide lancera le jeu à la taille de ton écran ({0}), avec le champ de vision et le HUD adaptés.',
  'Install VI-Ultrawide in Runtimes to fill this {0} screen: without it only 3440×1440 and 5120×1440 are native.':
    'Installe VI-Ultrawide dans Composants pour remplir cet écran {0} : sans lui, seuls le 3440×1440 et le 5120×1440 sont natifs.',
  'Caps the VRAM allocation budget used by the compatibility layer. Empty: 8900 MB, as LarpCeption\'s own launch scripts use.':
    'Plafonne le budget d’allocation VRAM de la couche de compatibilité. Vide : 8900 Mo, comme les scripts de lancement officiels de LarpCeption.',
  'Caps texture and geometry streaming memory requested by the title. Values under 3977 MB are not used: they trip the title\'s stream-pool check and crash it.':
    'Plafonne la mémoire de streaming des textures et de la géométrie. Les valeurs sous 3977 Mo sont ignorées : elles déclenchent la vérification du pool de streaming du jeu et le font planter.',
  'Upscaler set to Auto: frame generation needs DLSS, FSR, DittoSR or XeSS upscaling.':
    'Mise à l’échelle passée sur Auto : la génération d’images a besoin de DLSS, FSR, DittoSR ou XeSS.',
  'Frame generation turned off: it does not run with the game\'s own upscaling.':
    'Génération d’images coupée : elle ne marche pas avec la mise à l’échelle d’origine du jeu.',
  'Needs Controller Reader set to PlayStation (HID): SDL3 cannot send DualSense effects.':
    'Il faut le lecteur de manette sur PlayStation (HID) : SDL3 ne sait pas envoyer les effets DualSense.',
  'Only when DualSense Adaptive Triggers is on.': 'Seulement quand les gâchettes adaptatives DualSense sont activées.',
  'These keys do two things at once in game. Rebind one of them.':
    'Ces touches font deux choses à la fois en jeu. Change l’une des deux.',
  'D-pad (1–4, fixed)': 'Croix directionnelle (1–4, fixe)',
  'RTX 50: multi frame generation up to 6x is native, nothing to unlock.':
    'RTX 50 : la génération multi-images jusqu’à 6x est native, rien à débloquer.',
  'RTX 40: LarpCeption\'s built-in unlocker opens 3x and 4x on DLSS Frame Generation.':
    'RTX 40 : le déblocage intégré à LarpCeption ouvre le 3x et le 4x de la DLSS Frame Generation.',
  'RTX 40: an MFG-Unlocker DLL is installed but Streamline is not, so the DLL cannot work and LarpCeption skips its own unlock. Install Streamline in Runtimes (or remove the DLL from the mfg folder).':
    'RTX 40 : un DLL MFG-Unlocker est installé mais pas Streamline, donc le DLL ne peut pas marcher et LarpCeption saute son propre déblocage. Installe Streamline dans Composants (ou retire le DLL du dossier mfg).',
  'RTX {0}: Streamline and the MFG-Unlocker are installed for DLSS Frame Generation. If the game stays on "DLSS-G through Streamline: off", pick the MVFG frame generator: it runs on any card, up to 6x.':
    'RTX {0} : Streamline et le MFG-Unlocker sont installés pour la DLSS Frame Generation. Si le jeu reste sur « DLSS-G through Streamline: off », choisis le générateur MVFG : il marche sur toutes les cartes, jusqu’à 6x.',
  'RTX {0}: DLSS Frame Generation only runs here through Streamline and the MFG-Unlocker. Missing: {1}. Install them in Runtimes, or pick the MVFG frame generator, which needs neither.':
    'RTX {0} : ici, la DLSS Frame Generation ne marche qu’avec Streamline et le MFG-Unlocker. Manquant : {1}. Installe-les dans Composants, ou choisis le générateur MVFG, qui n’a besoin d’aucun des deux.',
  'Matches the recommendation for {0} GB: {1}.': 'Correspond à la recommandation pour {0} GB : {1}.',
  'Memory and disk': 'Mémoire et disque',
  'Missing shader-replace folder next to larp.exe. Extract the full LarpCeption-win64.zip archive (including shader-replace) into one folder.':
    'Dossier shader-replace absent à côté de larp.exe. Extrais l’archive complète LarpCeption-win64.zip (shader-replace inclus) dans un seul dossier.',
  'Missing: {0}': 'Manquants : {0}',
  'NVIDIA driver': 'Pilote NVIDIA',
  'NVIDIA shader cache profile': 'Profil de cache de shaders NVIDIA',
  'None running. If buttons still feel swapped, turn off Steam Input for LarpCeption (when added to Steam) and the controller\'s own remap app (e.g. SCUF).':
    'Aucun en cours. Si les boutons semblent inversés, désactive Steam Input pour LarpCeption (une fois ajouté à Steam) et l’application de remap de la manette (SCUF, par exemple).',
  'Nothing changes until you press a button.':
    'Rien ne change tant que tu n’as pas cliqué sur un bouton.',
  'Off: DLSS Frame Generation cannot run without it.':
    'Désactivée : la Frame Gen DLSS ne peut pas fonctionner sans elle.',
  'On (needed for DLSS Frame Generation).': 'Activée (nécessaire à la Frame Gen DLSS).',
  'Only {0} GB free on the shader cache drive: keep at least 20 GB free.':
    'Seulement {0} GB libres sur le disque du cache de shaders : garde au moins 20 GB libres.',
  'Overlays': 'Overlays',
  'Recommended for {0} GB: {1}.': 'Recommandé pour {0} GB : {1}.',
  'Remove foreign shaders': 'Supprimer les shaders étrangers',
  'Set to High performance.': 'Réglée sur Hautes performances.',
  'Set to System Managed': 'Fichier d’échange géré par le système',
  'Settings for your VRAM': 'Réglages pour ta VRAM',
  'Shader replacements': 'Remplacements de shaders',
  'Starting PowerShell': 'Démarrage de PowerShell',
  'System managed, but only {0} GB free on {1} — Windows needs ~20 GB free to grow the pagefile or the game can crash with os error 1455.':
    'Géré par le système, mais seulement {0} GB libres sur {1} — Windows a besoin d’environ 20 GB libres pour étendre le fichier d’échange, sinon le jeu peut planter avec l’erreur 1455.',
  'System managed: Windows grows it when the game needs more memory.':
    'Géré par le système : Windows l’étend quand le jeu a besoin de plus de mémoire.',
  'The change was not made (administrator approval canceled or failed).':
    'Le changement n’a pas été fait (autorisation administrateur annulée ou échouée).',
  'The driver\'s shader heap is at its default 512 MB: 8 GB cards can hit 0x887A0005 device resets.':
    'Le tas de shaders du pilote est à sa valeur par défaut de 512 MB : les cartes 8 GB peuvent subir des resets 0x887A0005.',
  'The driver\'s shader heap is raised for larp.exe (fewer 0x887A0005 device resets).':
    'Le tas de shaders du pilote est augmenté pour larp.exe (moins de resets de périphérique 0x887A0005).',
  'The files the game checks at start are there.':
    'Les fichiers vérifiés par le jeu au démarrage sont présents.',
  'The shader-replace folder has no LarpCeption shader files. Re-extract shader-replace from LarpCeption-win64.zip.':
    'Le dossier shader-replace ne contient aucun shader LarpCeption. Ré-extrais shader-replace depuis LarpCeption-win64.zip.',
  'This PC has more than one GPU. Windows may run the game on the integrated one (very slow, or 0xC0000409 crashes).':
    'Ce PC a plus d’un GPU. Windows peut lancer le jeu sur le GPU intégré (très lent, ou plantages 0xC0000409).',
  'Turn on': 'Activer',
  'Turned off. The game needs one: crashes with os error 1455 are likely.':
    'Désactivé. Le jeu en a besoin : des plantages en erreur 1455 sont probables.',
  'Use High performance GPU': 'Utiliser le GPU hautes performances',
  'Version {0}.': 'Version {0}.',
  'Windows pagefile': 'Fichier d’échange Windows',
  '{0} GB RAM.': '{0} GB de RAM.',
  '{0} GB RAM: 16 GB or more is needed; keep the pagefile System Managed and close other apps.':
    '{0} GB de RAM : il en faut 16 GB ou plus ; garde le fichier d’échange géré par le système et ferme les autres applications.',
  '{0} GB free on the shader cache drive.': '{0} GB libres sur le disque du cache de shaders.',
  '{0} running: it can swap triggers and bumpers or send each button twice. Close it while playing (LarpCeption reads Xbox, PlayStation and most pads directly).':
    '{0} en cours : il peut inverser gâchettes et boutons ou envoyer chaque bouton deux fois. Ferme-le pendant le jeu (LarpCeption lit directement les manettes Xbox, PlayStation et la plupart des autres).',
  '{0} running: its overlay can crash Frame Generation or cost frames. Close it if you have problems.':
    '{0} en cours : son overlay peut faire planter la génération d’images ou coûter des FPS. Ferme-le en cas de problème.',
  'A 60 Hz panel gains nothing from generated frames; it only adds latency.':
    'Un écran 60 Hz ne gagne rien à générer des images ; cela ne fait qu’ajouter de la latence.',
  'A {0} Hz panel is worth chasing; {1} keeps the picture smooth without touching the game\'s real frame rate.':
    'Un écran {0} Hz mérite d’être suivi ; {1} garde l’image fluide sans toucher à la fréquence réelle du jeu.',
  'AMD card: FSR is what the layer accelerates best on this hardware.':
    'Carte AMD : FSR est ce que la couche accélère le mieux sur ce matériel.',
  'Apply default': 'Appliquer par défaut',
  'Apply off': 'Appliquer désactivé',
  'At {0} {1} {2} card does not have the headroom to keep ray tracing smooth.':
    'En {0}, cette carte n’a pas la marge pour garder le ray tracing fluide.',
  'Cuts the delay between the pad and what you see, with no cost on the card.':
    'Réduit le délai entre la manette et ce que tu vois, sans coût pour la carte.',
  'Intel card: XeSS runs on its own matrix units.':
    'Carte Intel : XeSS tourne sur ses propres unités matricielles.',
  'NVIDIA {0}: DLSS is the one with the best picture per frame here.':
    'NVIDIA {0} : DLSS offre ici la meilleure image par image.',
  'The card has the headroom, so the title can render at full size.':
    'La carte a la marge, le jeu peut donc rendre en pleine taille.',
  'The card is short on headroom at this resolution; FSR buys the frames back.':
    'La carte manque de marge à cette résolution ; FSR récupère les images.',
  'The frame stays inside a 7 ms budget, so holding clocks high pays for itself.':
    'L’image reste dans un budget de 7 ms, donc maintenir les fréquences hautes est rentable.',
  'This card would lose more in input latency than it gains in smoothness.':
    'Cette carte perdrait plus en latence d’entrée qu’elle ne gagnerait en fluidité.',
  'Your monitor runs {0} at {1} Hz; the game should match it.':
    'Ton écran tourne en {0} à {1} Hz ; le jeu devrait suivre.',
  'Your monitor\'s current mode could not be read.':
    'Le mode actuel de ton écran n’a pas pu être lu.',
  'Your panel refreshes at {0} Hz; a cap it can hold steadies the frame time.':
    'Ton écran rafraîchit à {0} Hz ; un plafond qu’il tient stabilise le temps d’image.',
  'Your settings already match what this machine can do.':
    'Tes réglages correspondent déjà à ce que cette machine peut faire.',
  'entry mid': 'milieu d’entrée de gamme',
  'high end': 'haut de gamme',
  'upper mid': 'milieu-haut de gamme',
  '{0} GB at {1}: each level down takes about three quarters off the nearest textures\' memory.':
    '{0} GB en {1} : chaque niveau en moins retire environ trois quarts de la mémoire des textures les plus proches.',
  '{0} GB of VRAM covers the nearest textures at this resolution.':
    '{0} GB de VRAM suffisent pour les textures les plus proches à cette résolution.',
  '{0} change left to match your hardware.':
    '{0} changement restant pour correspondre à ton matériel.',
  '{0} changes left to match your hardware.':
    '{0} changements restants pour correspondre à ton matériel.',
  '{0} changes would give this card more of its headroom back.':
    '{0} changements rendraient de la marge à cette carte.',
  '{0} plus {1} GB has the space for the ray-traced passes here.':
    '{0} plus {1} GB ont la place pour les passes de ray tracing ici.',
  '{0} settings are fighting your {1} setup.':
    '{0} réglages se battent contre ta configuration {1}.',
  '{0} with {1} GB of VRAM has the room for Series X\'s higher presets.':
    '{0} avec {1} GB de VRAM a la place pour les préréglages plus élevés de la Series X.',
  '{0} with {1} GB: Series S asks less of the card, which keeps {2} fps steadier.':
    '{0} avec {1} GB : la Series S demande moins à la carte, ce qui rend {2} fps plus régulier.',
  '{0} · newest {1}': '{0} · plus récente {1}',
  '{0} · {1}/100': '{0} · {1}/100',
  'entry class card · score {0}/100': 'carte entrée de gamme · score {0}/100',
  'entry mid class card · score {0}/100': 'carte milieu d’entrée de gamme · score {0}/100',
  'high end class card · score {0}/100': 'carte haut de gamme · score {0}/100',
  'mid class card · score {0}/100': 'carte milieu de gamme · score {0}/100',
  'upper mid class card · score {0}/100': 'carte milieu-haut de gamme · score {0}/100',
  '{0} class card · score {1}/100': 'carte {0} · score {1}/100',
  'A second key that also sends the X button (melee). Unbound by default.':
    'Une seconde touche qui envoie aussi le bouton X (mêlée). Non assignée par défaut.',
  'Backs out of a menu or cancels the current action. Shares the B button.':
    'Sort d’un menu ou annule l’action en cours. Partage le bouton B.',
  'Cancel / Back (B)': 'Annuler / Retour (B)',
  'Checking…': 'Vérification…',
  'Classic PC is the recommended layout: it maps traditional PC keys onto the game\'s Default pad scheme so every key does what its name says — Space jumps, Shift runs, Ctrl crouches. Modern PC keeps the engine\'s stock defaults, where the ini names follow the Xbox buttons instead, so Shift lands on A (the jump button) and Space lands on X (melee). AZERTY (ZQSD) is the Classic PC layout written with French key caps, so forward stays under the same finger — the launcher picks it by itself on a French keyboard. Editing any key turns the profile into Custom.':
    'Classic PC est la disposition recommandée : elle pose les touches PC classiques sur le schéma de manette par défaut du jeu, donc chaque touche fait ce que son nom annonce — Espace saute, Maj court, Ctrl s’accroupit. Modern PC garde les valeurs d’origine du moteur, où les noms de l’ini suivent les boutons Xbox : Maj tombe donc sur A (le saut) et Espace sur X (la mêlée). AZERTY (ZQSD) est cette même disposition Classic PC écrite avec des touches françaises, pour que l’avant reste sous le même doigt — le launcher la choisit tout seul sur un clavier français. Modifier une touche transforme le profil en Personnalisé.',
  'Confirm / Accept (A)': 'Confirmer / Valider (A)',
  'Context Interact (D-pad Right)': 'Interaction contextuelle (croix vers la droite)',
  'Cover / Vehicle Fire (RB)': 'Couverture / Tir depuis véhicule (RB)',
  'Crouch / Reload / Back (B)': 'Accroupi / Recharger / Retour (B)',
  'Everything is up to date: Launcher v{0}, {1}.': 'Tout est à jour : launcher v{0}, {1}.',
  'Extra Melee Key (X)': 'Touche de mêlée en plus (X)',
  'Focus / Special Ability (LS+RS)': 'Concentration / Capacité spéciale (LS+RS)',
  'Handbrake (A, Keyboard Driving)': 'Frein à main (A, conduite clavier)',
  'Install LarpCeption v{0}': 'Installer LarpCeption v{0}',
  'Intel 11th Gen+ (Rocket Lake and newer)':
    'Intel 11e gén. et plus récent (Rocket Lake et suivants)',
  'Any AVX2 CPU (most compatible)': 'Tout processeur AVX2 (le plus compatible)',
  'Interact / Enter–Exit Vehicle (Y)': 'Interagir / Entrer–Sortir du véhicule (Y)',
  'Jump / Climb / Boat Jump (A)': 'Saut / Escalade / Saut de bateau (A)',
  'LarpCeption Launcher v{0} is available (you have v{1})':
    'Le launcher LarpCeption v{0} est disponible (tu as la v{1})',
  'LarpCeption Launcher v{0} is available (you have v{1}) — click to check, then install':
    'Le launcher LarpCeption v{0} est disponible (tu as la v{1}) — clique pour vérifier, puis installer',
  'LarpCeption v{0} ({1}) is available — click to install':
    'LarpCeption v{0} ({1}) est disponible — clique pour installer',
  'LarpCeption v{0} installed ({1}).': 'LarpCeption v{0} installé ({1}).',
  'LarpCeption v{0} is available': 'LarpCeption v{0} est disponible',
  'Launcher update{0}{1} · you have v{2}': 'Mise à jour du launcher{0}{1} · tu as la v{2}',
  'Launcher v{0} is available': 'Le launcher v{0} est disponible',
  'Launcher v{0} — check for a new launcher and LarpCeption release (GitHub)':
    'Launcher v{0} — vérifie un nouveau launcher et une nouvelle version de LarpCeption (GitHub)',
  'Left stick click in this title: holds the run on foot, sounds the horn at the wheel, works the landing gear in an aircraft. The ini calls it `crouch` — Shift in the Classic PC layout.':
    'Clic du stick gauche dans ce jeu : maintient la course à pied, klaxonne au volant, sort et rentre le train d’atterrissage en avion. L’ini l’appelle `crouch` — Maj dans la disposition Classic PC.',
  'Look Behind (RS)': 'Regarder derrière (RS)',
  'Melee / Switch Weapon (X)': 'Mêlée / Changer d’arme (X)',
  'Sprint / Run (L3)': 'Sprint / Course (L3)',
  'The D-pad Right context action: pick up, talk, open, use. `enter_vehicle` already covers it in the Classic PC layout.':
    'L’action contextuelle de la croix droite : ramasser, parler, ouvrir, utiliser. `enter_vehicle` la couvre déjà dans la disposition Classic PC.',
  'The game\'s jump, on Xbox A: jumps and climbs on foot, hops waves in a boat. The ini calls it `sprint` because the name follows the button, not the effect — Space in the Classic PC layout.':
    'Le saut du jeu, sur A Xbox : saute et escalade à pied, passe les vagues en bateau. L’ini l’appelle `sprint` parce que le nom suit le bouton, pas l’effet — Espace dans la disposition Classic PC.',
  'The handbrake at the wheel under Keyboard Driving, on the same A button as Jump. Space in the Classic PC layout.':
    'Le frein à main au volant avec la conduite clavier, sur le même bouton A que le saut. Espace dans la disposition Classic PC.',
  'The ini names follow the pad buttons (A, X, B, L3), not the action — each row below says what its button really does in this game':
    'Les noms de l’ini suivent les boutons (A, X, B, L3), pas l’action — chaque ligne dit ce que son bouton fait vraiment dans ce jeu',
  'The new launcher restarts itself. You are on v{0}.':
    'Le nouveau launcher redémarre tout seul. Tu es sur la v{0}.',
  'Validates a prompt or a menu entry. Shares the A button with Jump.':
    'Valide une invitation ou une entrée de menu. Partage le bouton A avec le saut.',
  'Weapon Wheel (LB)': 'Roue des armes (LB)',
  'Xbox B in this title: crouches and sneaks on foot, reloads a weapon, backs out of a menu. Ctrl in the Classic PC layout.':
    'B Xbox dans ce jeu : s’accroupit et avance discrètement à pied, recharge une arme, sort d’un menu. Ctrl dans la disposition Classic PC.',
  'Xbox X in this title: punches unarmed and switches weapon in a car. The ini name follows the button — Mouse3 / B in the Classic PC layout.':
    'X Xbox dans ce jeu : frappe à mains nues et change d’arme en voiture. Le nom de l’ini suit le bouton — Mouse3 / B dans la disposition Classic PC.',
  'Xbox Y: gets in, hijacks or gets out of a car or boat, and takes the context action. F in the Classic PC layout.':
    'Y Xbox : monte, détourne ou sort d’une voiture ou d’un bateau, et prend l’action contextuelle. F dans la disposition Classic PC.',
  '{0} · for {1}': '{0} · pour {1}',
  'Checking the newest DLSS5 One-Click release…':
    'Vérification de la dernière version de DLSS5 One-Click…',
  'DLSS 5 — Neural Rendering': 'DLSS 5 — Rendu neuronal',
  'DLSS5 One-Click is fetched, checked against its SHA-256, then opened.':
    'DLSS5 One-Click est récupéré, vérifié par son SHA-256, puis ouvert.',
  'In its window: Add a folder, pick the game folder, then Install.':
    'Dans sa fenêtre : Add a folder, choisis le dossier du jeu, puis Install.',
  'DLSS5 One-Click {0} downloaded and opened.': 'DLSS5 One-Click {0} téléchargé et ouvert.',
  'DLSS5 One-Click {0} opened.': 'DLSS5 One-Click {0} ouvert.',
  'Download and open': 'Télécharger et ouvrir',
  'Open DLSS 5': 'Ouvrir DLSS 5',
  'Unavailable: {0}': 'Indisponible : {0}',
  'v{0} is downloaded{1}{2} · open it, Add a folder, then Install.':
    'v{0} est téléchargé{1}{2} · ouvre-le, Add a folder, puis Install.',
  'v{0} will be downloaded{1}{2}, verified, then opened.':
    'v{0} sera téléchargé{1}{2}, vérifié, puis ouvert.',
  'DLSS 5 replaces the upscaler with the leaked neural build: ReShade plus the RenoDX DLSS 5 add-on, set up by DLSS5 One-Click (faisalkindi). The launcher fetches that tool, checks its SHA-256 and opens it — in its window use Add a folder, pick the game folder, then Install. F6 toggles neural rendering in game. Needs an RTX card; the game\'s own DLSS is optional.':
    'DLSS 5 remplace l’upscaler par la version neuronale (leak) : ReShade et l’add-on RenoDX DLSS 5, installés par DLSS5 One-Click (faisalkindi). Le launcher récupère cet outil, vérifie son SHA-256 et l’ouvre — dans sa fenêtre, Add a folder, choisis le dossier du jeu, puis Install. F6 active ou coupe le rendu neuronal en jeu. Il faut une carte RTX ; le DLSS du jeu est optionnel.',
  'GitHub\'s rate limit is reached; try again in a few minutes.':
    'La limite de requêtes GitHub est atteinte ; réessaie dans quelques minutes.',
  'LarpCeption {0} installed ({1} files).': 'LarpCeption {0} installé ({1} fichiers).',
  'The archive did not hold bin\\larp.exe ({0} files extracted into {1})':
    'L’archive ne contenait pas bin\\larp.exe ({0} fichiers extraits dans {1}).',
  'The downloaded archive held none of LarpCeption\'s files':
    'L’archive téléchargée ne contenait aucun fichier de LarpCeption.',
  'DLSS 5 installed': 'DLSS 5 installé',
  'DLSS 5 installed in the game folder.': 'DLSS 5 installé dans le dossier du jeu.',
  'DLSS 5 removed': 'DLSS 5 retiré',
  'DLSS 5 removed from the game folder.': 'DLSS 5 retiré du dossier du jeu.',
  'DLSS 5 replaces the upscaler with the leaked neural build: ReShade plus the DLSS5-Feeder add-on, with LumeniteFX supplying the motion vectors. The launcher installs it itself, straight into the game folder — ReShade becomes dxgi.dll, the effects go under reshade-shaders\\. In game, F6 toggles neural rendering and F10 opens ReShade\'s own settings. Needs an RTX card.':
    'DLSS 5 remplace l’upscaler par le build neuronal : ReShade, l’add-on DLSS5-Feeder et LumeniteFX pour les vecteurs de mouvement. Le launcher l’installe lui-même, directement dans le dossier du jeu — ReShade devient dxgi.dll, les effets vont dans reshade-shaders\\. En jeu, F6 active/désactive le rendu neuronal et F10 ouvre les réglages de ReShade. Nécessite une carte RTX.',
  'DLSS 5 was not installed by this launcher; there is nothing to remove':
    'DLSS 5 n’a pas été installé par ce launcher ; il n’y a rien à retirer.',
  'DLSS5-Feeder downloaded': 'DLSS5-Feeder téléchargé',
  'DLSS5-Feeder {0} publishes no zip': 'DLSS5-Feeder {0} ne publie aucun zip',
  'Downloading DLSS5-Feeder…': 'Téléchargement de DLSS5-Feeder…',
  'Downloading LumeniteFX…': 'Téléchargement de LumeniteFX…',
  'Downloading ReShade…': 'Téléchargement de ReShade…',
  'Downloading {0}…': 'Téléchargement de {0}…',
  'Install DLSS 5': 'Installer DLSS 5',
  'Installed ({0} files) · Feeder {1} · ReShade {2} · {3}':
    'Installé ({0} fichiers) · Feeder {1} · ReShade {2} · {3}',
  'LumeniteFX downloaded': 'LumeniteFX téléchargé',
  'Neural rendering (DLSS 5)': 'Rendu neuronal (DLSS 5)',
  'Not installed.': 'Non installé.',
  'Not installed. About 60 MB of downloads; data\\ and cache\\ are left alone.':
    'Non installé. Environ 60 Mo à télécharger ; data\\ et cache\\ ne sont pas touchés.',
  'ReShade downloaded': 'ReShade téléchargé',
  'ReShade {0} in place': 'ReShade {0} en place',
  'Reading the game folder…': 'Lecture du dossier du jeu…',
  'Refusing to download {0} from an unknown host':
    'Téléchargement de {0} refusé depuis un hôte inconnu',
  'Reinstall': 'Réinstaller',
  'Remove': 'Retirer',
  'Set the LarpCeption executable before installing DLSS 5 ({0})':
    'Choisis l’exécutable LarpCeption avant d’installer DLSS 5 ({0}).',
  'The LumeniteFX archive layout changed: no lumenite_*.fx shader in it':
    'La disposition de l’archive LumeniteFX a changé : aucun shader lumenite_*.fx dedans.',
  'The game executable is missing: {0}': 'L’exécutable du jeu est introuvable : {0}',
  'The zip holds no {0}': 'Le zip ne contient pas {0}',
  'The {0} download returned HTTP {1}': 'Le téléchargement de {0} a renvoyé HTTP {1}',
  '{0} already exists and is not ReShade (DXVK, Special K, another injector?). Move it away first.':
    '{0} existe déjà et n’est pas ReShade (DXVK, Special K, un autre injecteur ?). Déplace-le d’abord.',
  '{0} file(s) removed': '{0} fichier(s) retirés',
  '{0} file(s) were deleted since the install; install again to put them back.':
    '{0} fichier(s) ont été supprimés depuis l’installation ; réinstalle pour les remettre.',

  // ── Commandes : noms et descriptions des boutons ─────────────────────────
  'Run / Sprint (A)':
    'Courir / Sprint (A)',
  'Xbox A in this title: hold it to run and sprint on foot. The ini calls it `sprint` because the name follows the button — Shift in the Classic PC layout.':
    'Touche A Xbox dans ce jeu : maintiens-la pour courir et sprinter à pied. Le fichier ini l\'appelle `sprint` parce que le nom suit le bouton — Maj dans la disposition Clavier PC classique.',
  'Jump / Climb (X)':
    'Sauter / Grimper (X)',
  'Xbox X in this title: jumps, climbs and vaults on foot, hops the waves in a boat. The ini name follows the button — Space in the Classic PC layout.':
    'Touche X Xbox dans ce jeu : saute, grimpe et franchit à pied, fait sauter un bateau par-dessus les vagues. Le nom ini suit le bouton — Espace dans la disposition Clavier PC classique.',
  'A second key that also sends the X button (jump). Unbound by default.':
    'Une seconde touche qui envoie aussi le bouton X (saut). Non assignée par défaut.',
  'Reload / Back (B)':
    'Recharger / Retour (B)',
  'Xbox B in this title: reloads a weapon and backs out of a menu. R in the Classic PC layout.':
    'Touche B Xbox dans ce jeu : recharge une arme et sort d\'un menu. R dans la disposition Clavier PC classique.',
  'Interact / Enter-Exit Vehicle (Y)':
    'Interagir / Entrer-Sortir du véhicule (Y)',
  'The D-pad Right context action: pick up, talk, open, use. E in the Classic PC layout.':
    'L\'action contextuelle de la croix directionnelle droite : ramasser, parler, ouvrir, utiliser. E dans la disposition Clavier PC classique.',
  'Opens the weapon wheel; the mouse picks the item and the wheel scrolls through it. Tab in the Classic PC layout.':
    'Ouvre la roue des armes ; la souris choisit l\'objet et la molette fait défiler. Tab dans la disposition Clavier PC classique.',
  'Takes cover on foot, fires from a car or a boat. Q in the Classic PC layout, Mouse5 on AZERTY.':
    'Se mettre à couvert à pied, tirer depuis une voiture ou un bateau. Q dans la disposition Clavier PC classique, Mouse5 en AZERTY.',
  'Crouch / Stealth (L3)':
    'S\'accroupir / Furtif (L3)',
  'Left stick click in this title: crouches and sneaks on foot, sounds the horn at the wheel, works the landing gear in an aircraft. The ini calls it `crouch` — Ctrl in the Classic PC layout.':
    'Clic du stick gauche dans ce jeu : s\'accroupir et avancer discrètement à pied, klaxonner au volant, sortir le train d\'atterrissage en avion. Le fichier ini l\'appelle `crouch` — Ctrl dans la disposition Clavier PC classique.',
  'Looks over the shoulder on foot and at the wheel. C in the Classic PC layout.':
    'Regarde par-dessus l\'épaule à pied et au volant. C dans la disposition Clavier PC classique.',
  'Triggers the characters special ability with one key. Caps Lock in the Classic PC layout.':
    'Déclenche la capacité spéciale du personnage avec une seule touche. Verr. Maj dans la disposition Clavier PC classique.',
  'Melee / jump':
    'Mêlée / saut',
  'Every profile here is the layout this build actually answers: Shift runs (pad A), Space jumps (pad X), Ctrl crouches (pad L3), R reloads (pad B), F enters a vehicle (pad Y). Classic PC and Modern PC are that same stock layout. AZERTY (ZQSD) is the same keys written with French caps, so forward stays under the same finger - the launcher picks it by itself on a French keyboard. Editing any key turns the profile into Custom.':
    'Chaque profil est la disposition à laquelle cette version répond vraiment : Maj court (bouton A), Espace saute (bouton X), Ctrl s\'accroupit (bouton L3), R recharge (bouton B), F entre dans un véhicule (bouton Y). PC classique et PC moderne sont cette même disposition d\'origine. AZERTY (ZQSD) est la même disposition écrite avec les touches françaises, pour que l\'avant reste sous le même doigt - le lanceur la choisit seul sur un clavier français. Modifier une touche transforme le profil en Personnalisé.',
  'The game\'s jump, on Xbox A: jumps and climbs on foot, hops waves in a boat. The ini calls it `sprint` because the name follows the button, not the effect ÔÇö Space in the Classic PC layout.':
    'Le saut du jeu, sur le bouton A Xbox : saute et grimpe à pied, fait sauter un bateau sur les vagues. Le fichier ini l\'appelle `sprint` parce que le nom suit le bouton, pas l\'effet — Espace dans la disposition Classic PC.',
  'Xbox X in this title: punches unarmed and switches weapon in a car. The ini name follows the button ÔÇö Mouse3 / B in the Classic PC layout.':
    'Touche X Xbox dans ce jeu : donne des coups de poing à mains nues et change d\'arme en voiture. Le nom ini suit le bouton — Mouse3 / B dans la disposition Classic PC.',
  'Interact / EnterÔÇôExit Vehicle (Y)':
    'Interagir / Entrer-Sortir du véhicule (Y)',
  'Left stick click in this title: holds the run on foot, sounds the horn at the wheel, works the landing gear in an aircraft. The ini calls it `crouch` ÔÇö Shift in the Classic PC layout.':
    'Clic du stick gauche dans ce jeu : maintient la course à pied, klaxonne au volant, commande le train d\'atterrissage en avion. Le fichier ini l\'appelle `crouch` — Maj dans la disposition Classic PC.',
  'Installed ({0} files) · Feeder {1} · ReShade {2} · RenoDX {3} · {4}':
    'Installé ({0} fichiers) · Feeder {1} · ReShade {2} · RenoDX {3} · {4}',
  'DLSS 5 replaces the upscaler with the leaked neural build: ReShade, the DLSS5-Feeder add-on (LumeniteFX supplies its motion vectors), the RenoDX DLSS5 neural consumer and the NVIDIA DLSSNR runtime. The launcher installs it itself, straight into the game folder — ReShade becomes dxgi.dll, the effects go under reshade-shaders\\. In game, Home opens ReShade: the DLSS 5 Neural Rendering tab (F6 inside it) drives the neural pass. Needs an RTX card.':
    'DLSS 5 remplace l\'upscaler par la build neurale leakée : ReShade, l\'add-on DLSS5-Feeder (LumeniteFX lui fournit les vecteurs de mouvement), le consommateur neuronal RenoDX DLSS5 et le runtime DLSSNR de NVIDIA. Le lanceur l\'installe lui-même, directement dans le dossier du jeu — ReShade devient dxgi.dll, les effets vont sous reshade-shaders\\. En jeu, Home ouvre ReShade : l\'onglet DLSS 5 Neural Rendering (F6 dedans) pilote la passe neurale. Nécessite une carte RTX.',
  // Shader preparation.
  'All set. Your first start is long: the game prepares its shaders. Wait for the counter at the top of its window to fill up; the keys and the controller only answer after that.':
    'Tout est prêt. Le premier lancement est long : le jeu prépare ses shaders. Attends que le compteur en haut de sa fenêtre soit rempli ; les touches et la manette ne répondent qu’après.',
  'Opening the game to prepare its shaders. Leave its window open, it closes by itself.':
    'Le jeu s’ouvre pour préparer ses shaders. Laisse sa fenêtre ouverte, elle se ferme toute seule.',
  'Making {0} pipelines. The counter is at the top of the game window, which closes by itself.':
    'Préparation de {0} pipelines. Le compteur est en haut de la fenêtre du jeu, qui se ferme toute seule.',
  'Shaders ready: {0} pipelines checked, {1} of them new.':
    'Shaders prêts : {0} pipelines vérifiés, dont {1} nouveaux.',
  'Nothing to prepare yet: the first game does it. Click Play and wait for the counter at the top of the game window to fill up; the keys and the controller only answer after that.':
    'Rien à préparer pour l’instant : la première partie s’en charge. Clique sur Jouer et attends que le compteur en haut de la fenêtre du jeu soit rempli ; les touches et la manette ne répondent qu’après.',
  'This LarpCeption version cannot prepare the shaders ahead. Just click Play: the game prepares them itself when it starts.':
    'Cette version de LarpCeption ne peut pas préparer les shaders à l’avance. Clique simplement sur Jouer : le jeu les prépare lui-même au démarrage.',
  "After a driver or LarpCeption update: makes the game's shaders ahead, so the next start is short":
    'Après une mise à jour du pilote ou de LarpCeption : prépare les shaders du jeu à l’avance, pour que le prochain démarrage soit court',
  // First-run guide.
  'Updating…': 'Installation…',
  'The download server could not be reached. Check your Internet connection, then try again.':
    'Impossible de joindre le serveur de téléchargement. Vérifie ta connexion Internet, puis réessaie.',
  'Preparing…':
    'Préparation…',
  'Downloading official archive':
    'Téléchargement des composants officiels',
  'Verifying archive files':
    'Vérification des fichiers',
  'Installing verified files':
    'Installation des fichiers vérifiés',
  'Verifying SHA-256…':
    'Vérification du fichier…',
  'Downloading LarpCeption {0} ({1})…':
    'Téléchargement de LarpCeption {0}…',
  'Installing LarpCeption {0}…':
    'Installation de LarpCeption {0}…',
  'Set up':
    'Installer',
  'Getting started':
    'Premiers pas',
  'Back to the guide':
    'Retour au guide',
  'The folder of your copy of the game, the one with game_scarlett_master.exe in it.':
    'Le dossier de ta copie du jeu, celui qui contient game_scarlett_master.exe.',
  'Install LarpCeption':
    'Installer LarpCeption',
  'It runs the game on your PC. The launcher picks the right version for your processor.':
    'C’est lui qui fait tourner le jeu sur ton PC. Le launcher choisit la bonne version pour ton processeur.',
  'I already have it':
    'Je l’ai déjà',
  'Install the components':
    'Installer les composants',
  'DLSS, FSR, XeSS and Direct3D files are in place.':
    'Les fichiers DLSS, FSR, XeSS et Direct3D sont en place.',
  '{0} to download: DLSS, FSR, XeSS, Direct3D. Each file is verified.':
    '{0} à télécharger : DLSS, FSR, XeSS, Direct3D. Chaque fichier est vérifié.',
  'DLSS, FSR, XeSS and Direct3D: the files that give you more FPS.':
    'DLSS, FSR, XeSS et Direct3D : les fichiers qui te donnent plus de FPS.',
  'Details':
    'Détails',
  'Check your PC':
    'Vérifier ton PC',
  'Nothing to fix.':
    'Rien à corriger.',
  '{0} to look at to avoid crashes and low FPS. Recommended, not required.':
    '{0} à regarder pour éviter les crashs et les FPS bas. Conseillé, pas obligatoire.',
  'Finds the usual causes of crashes and low FPS, and fixes them in one click.':
    'Trouve les causes habituelles de crashs et de FPS bas, et les corrige en un clic.',
  'Check and fix':
    'Vérifier et corriger',
  'Finish':
    'Terminer',
  'Everything is installed. You can play.':
    'Tout est installé. Tu peux jouer.',
  'Everything is installed. Step 4 is optional.':
    'Tout est installé. L’étape 4 est facultative.',
  'Install everything for me':
    'Tout installer pour moi',
  'Start with step 1: choose your game folder.':
    'Commence par l’étape 1 : choisis le dossier du jeu.',
  'You can leave this window open, it continues by itself.':
    'Laisse cette fenêtre ouverte, ça continue tout seul.',
  'Does steps 2 and 3 by itself, from the official releases.':
    'Fait les étapes 2 et 3 tout seul, depuis les versions officielles.',
  'Skip':
    'Passer',
  'Finish setup':
    'Terminer la configuration',
  'Fix in Game & Paths':
    'Corriger dans Jeu et chemins',
  'Four steps and you can play. The launcher does most of them for you.':
    'Quatre étapes et tu peux jouer. Le launcher en fait la plus grande partie pour toi.',
}
