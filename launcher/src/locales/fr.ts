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
  'Back to the stock Modern PC layout': 'Revenir au profil Modern PC d’origine',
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
  'Automatically unlocks native Streamline DLSS Frame Generation (2×–4×) on GeForce RTX 20/30/40 GPUs.':
    'Débloque automatiquement la génération d’images DLSS Streamline native (2×–4×) sur les cartes GeForce RTX 20/30/40.',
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
  'Modern PC': 'Modern PC',
  'Classic PC': 'Classic PC',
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
  'Which devices the engine answers. Auto leaves keyboard, mouse and any controller live at once. Keyboard & Mouse turns on raw mouse look and the controls.ini layout and forces key-cap prompts. Gamepad switches the whole keyboard/mouse layer off, bindings included.':
    'Les périphériques auxquels le moteur répond. Auto laisse clavier, souris et manette actifs en même temps. Clavier et souris active la visée souris brute et la disposition controls.ini, et force les invites en touches. Manette coupe toute la couche clavier/souris, assignations comprises.',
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
  'Filter advanced &amp; engine settings…': 'Filtrer les réglages avancés et moteur…',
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
}
