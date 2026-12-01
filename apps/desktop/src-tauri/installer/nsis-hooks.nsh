; OpenShellOrg CLI Shim hook for Scribe NSIS installer (SH-n compliant).
; Registers `%USERPROFILE%\.local\bin\scribe.cmd` without mutating Windows PATH.

!macro NSIS_HOOK_POSTINSTALL
  ReadEnvStr $R0 "USERPROFILE"
  StrCmp $R0 "" skip_shim_install
  CreateDirectory "$R0\.local\bin"
  FileOpen $R1 "$R0\.local\bin\scribe.cmd" w
  IfErrors skip_shim_install
  FileWrite $R1 "@echo off$\r$\n"
  FileWrite $R1 "$\"$INSTDIR\bin\scribe.exe$\" %*$\r$\n"
  FileClose $R1
  skip_shim_install:
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ReadEnvStr $R0 "USERPROFILE"
  StrCmp $R0 "" skip_shim_uninstall
  Delete "$R0\.local\bin\scribe.cmd"
  skip_shim_uninstall:
!macroend
