Option Explicit
Dim fso, sh, here, pidFile, pid
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
here = fso.GetParentFolderName(WScript.ScriptFullName)
pidFile = here & "\run.pid"
If Not fso.FileExists(pidFile) Then
  WScript.Quit 0
End If
pid = Trim(fso.OpenTextFile(pidFile, 1).ReadAll)
If Len(pid) > 0 Then
  sh.Run "taskkill /PID " & pid & " /T /F", 0, True
End If
On Error Resume Next
fso.DeleteFile pidFile, True
