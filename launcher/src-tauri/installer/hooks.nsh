; The launcher's data folder (%APPDATA%\com.larpception.launcher) also holds
; LarpCeption itself and the game's saves. Tauri's uninstaller deletes that
; whole folder when its checkbox is ticked; here the checkbox only removes the
; launcher's own settings and caches, and the saves always stay.
Var LauncherDataChecked

!macro NSIS_HOOK_PREUNINSTALL
  StrCpy $LauncherDataChecked $DeleteAppDataCheckboxState
  ; Never let the template remove the folder itself.
  StrCpy $DeleteAppDataCheckboxState 0
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $LauncherDataChecked = 1
  ${AndIf} $UpdateMode <> 1
    SetShellVarContext current
    Delete "$APPDATA\${BUNDLEID}\launcher-config.json"
    Delete "$APPDATA\${BUNDLEID}\*.etag"
    Delete "$APPDATA\${BUNDLEID}\*-release.json"
    Delete "$APPDATA\${BUNDLEID}\last-driver.txt"
    RMDir /r "$APPDATA\${BUNDLEID}\webview"
    RMDir /r "$APPDATA\${BUNDLEID}\logs"
    RMDir /r "$APPDATA\${BUNDLEID}\cache"
  ${EndIf}
!macroend
