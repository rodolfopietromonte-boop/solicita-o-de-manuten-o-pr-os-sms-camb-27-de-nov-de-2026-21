Unicode true
!include "MUI2.nsh"

!define APP_NAME "Manutenção SMS Cambé"
!define APP_DIR_NAME "ManutencaoSMSCambe"
!define APP_EXE "ManutencaoSMSCambe.exe"
!define APP_VERSION "1.0.0"
!define APP_PUBLISHER "Prefeitura Municipal de Cambé - SMS"
!define APP_URL "https://solicita-o-de-manuten-o-pr-os-sms-c.vercel.app/"
!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_DIR_NAME}"

Name "${APP_NAME}"
OutFile "build/Manutencao-SMS-Cambe-Setup.exe"
InstallDir "$LOCALAPPDATA\${APP_DIR_NAME}"
InstallDirRegKey HKCU "Software\${APP_DIR_NAME}" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma

!define MUI_ICON "manutencao-sms-cambe.ico"
!define MUI_UNICON "manutencao-sms-cambe.ico"
!define MUI_ABORTWARNING

!define MUI_WELCOMEPAGE_TITLE "Instalação — ${APP_NAME}"
!define MUI_WELCOMEPAGE_TEXT "Este assistente instalará o aplicativo ${APP_NAME} no seu computador com acesso rápido pela Área de Trabalho e Menu Iniciar.$\r$\n$\r$\nNão exige permissão de administrador e é atualizado automaticamente."

!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP_EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir ${APP_NAME} agora"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "PortugueseBR"

Section "Aplicativo"
  SetOutPath "$INSTDIR"
  File "build/${APP_EXE}"
  File "manutencao-sms-cambe.ico"

  WriteUninstaller "$INSTDIR\Desinstalar.exe"

  ; Start Menu shortcuts
  CreateDirectory "$SMPROGRAMS\${APP_NAME}"
  CreateShortCut "$SMPROGRAMS\${APP_NAME}\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\manutencao-sms-cambe.ico" 0
  CreateShortCut "$SMPROGRAMS\${APP_NAME}\Desinstalar.lnk" "$INSTDIR\Desinstalar.exe" "" "$INSTDIR\manutencao-sms-cambe.ico" 0

  ; Desktop shortcut
  CreateShortCut "$DESKTOP\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\manutencao-sms-cambe.ico" 0

  ; Register in Add/Remove Programs (per-user, no admin required)
  WriteRegStr HKCU "Software\${APP_DIR_NAME}" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayName" "${APP_NAME}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "Publisher" "${APP_PUBLISHER}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\manutencao-sms-cambe.ico"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "URLInfoAbout" "${APP_URL}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\${APP_NAME}\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\${APP_NAME}\Desinstalar.lnk"
  RMDir "$SMPROGRAMS\${APP_NAME}"

  Delete "$INSTDIR\${APP_EXE}"
  Delete "$INSTDIR\manutencao-sms-cambe.ico"
  Delete "$INSTDIR\Desinstalar.exe"
  RMDir "$INSTDIR"

  DeleteRegKey HKCU "${UNINSTALL_KEY}"
  DeleteRegKey HKCU "Software\${APP_DIR_NAME}"
SectionEnd
