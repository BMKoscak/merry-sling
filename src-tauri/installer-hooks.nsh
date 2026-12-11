; Merry Sling! installer styling. Tauri includes this file before it defines the installer pages
; (bundle > windows > nsis > installerHooks), so the Modern UI settings below apply to its pages.
; Look: night-navy welcome and finish pages and header banner with the game art, gold accents,
; a dark install log, and game-flavoured copy.

!define MUI_BGCOLOR "0B1430"
!define MUI_TEXTCOLOR "FFFFFF"
!define MUI_HEADERIMAGE_RIGHT
!define MUI_INSTFILESPAGE_COLORS "E8F0FF 0B1430"
!define MUI_INSTFILESPAGE_PROGRESSBAR "smooth"
!define MUI_ABORTWARNING
!define MUI_ABORTWARNING_TEXT "Leave now? Krampus would love that.$\r$\n$\r$\nQuit the Merry Sling! setup?"

; Welcome page
!define MUI_WELCOMEPAGE_TITLE "Krampus stole Christmas.$\r$\nLet's get it back!"
!define MUI_WELCOMEPAGE_TITLE_3LINES
!define MUI_WELCOMEPAGE_TEXT "This sets up Merry Sling! on your PC.$\r$\n$\r$\nFling Santa's team at Krampus's gingerbread forts, beat four bosses, play couch co-op with a friend and watch your best shots in slow-motion instant replays.$\r$\n$\r$\nIt only takes a moment. Press Next to start."

; Finish page (the Tauri template calls this macro right before it adds the page)
!macro NSIS_HOOK_PREFINISHPAGE
  !define MUI_FINISHPAGE_TITLE "You're all set!"
  !define MUI_FINISHPAGE_TITLE_3LINES
  !define MUI_FINISHPAGE_TEXT "Merry Sling! is ready. Grab a mouse or a controller and save Christmas.$\r$\n$\r$\nTip: plug in a second gamepad for couch co-op."
  !define MUI_FINISHPAGE_RUN_TEXT "Play Merry Sling! now"
  !define MUI_FINISHPAGE_LINK "Play free in your browser too: thebenn.me/merry-sling"
  !define MUI_FINISHPAGE_LINK_LOCATION "https://thebenn.me/merry-sling/"
  !define MUI_FINISHPAGE_LINK_COLOR "FFD84A"
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW MerrySlingFinishShow
!macroend

; Themed checkboxes ignore the page's text colour and would draw black text on the navy page.
; Drop the visual theme from the finish page's checkboxes so they use the white-on-navy colours.
Function MerrySlingFinishShow
  Push $0
  Push $1
  Push $2
  FindWindow $0 "#32770" "" $HWNDPARENT
  System::Call 'user32::GetWindow(p r0, i 5) p .r1' ; first child
  loop:
    StrCmp $1 0 done
    System::Call 'user32::GetWindowLong(p r1, i -16) i .r2'
    IntOp $2 $2 & 0xF
    ${If} $2 = 2  ; BS_CHECKBOX
    ${OrIf} $2 = 3 ; BS_AUTOCHECKBOX
      System::Call 'uxtheme::SetWindowTheme(p r1, w " ", w " ")'
      SetCtlColors $1 "FFFFFF" "0B1430"
    ${EndIf}
    System::Call 'user32::GetWindow(p r1, i 2) p .r1' ; next sibling
    Goto loop
  done:
  Pop $2
  Pop $1
  Pop $0
FunctionEnd
