$ErrorActionPreference='Stop'
[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
function Result($value){ [Console]::Write((ConvertTo-Json -InputObject $value -Depth 5 -Compress));exit 0 }
function Fail($msg){Result @{error=$msg}}
try {
  $req=([Console]::In.ReadToEnd() | ConvertFrom-Json)
  if($req.cmd -eq 'check'){Result @{access=$true;screen=$true}}
  if($req.cmd -eq 'catalog' -or $req.cmd -eq 'launch'){
    $apps=@(Get-StartApps | Where-Object {
      $_.AppID -match '^[A-Za-z0-9_!.{} ()+-]{1,180}$'
    })
    if($req.cmd -eq 'catalog'){
      $items=@($apps | ForEach-Object { @{name=$_.Name;appId=$_.AppID} })
      Result $items
    }
    $entry=@($apps | Where-Object {$_.AppID -ceq $req.appId})
    if($entry.Count -ne 1){Fail '没有找到已注册的应用'}
    $folder=(New-Object -ComObject Shell.Application).Namespace('shell:AppsFolder')
    $item=$folder.ParseName($entry[0].AppID)
    if(!$item){Fail '请先手动启动这个应用'}
    $item.InvokeVerb('open')
    Result @{pid=0}
  }
  Add-Type -AssemblyName System.Drawing,UIAutomationClient,UIAutomationTypes,WindowsBase
  Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class Win {
  [StructLayout(LayoutKind.Sequential)] public struct Rect{ public int left,top,right,bottom; }
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr value);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr w);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr w);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr w,out Rect r);
  [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr w,IntPtr h,uint flags);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr w);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f,uint x,uint y,int d,UIntPtr info);
}
'@
  [void][Win]::SetThreadDpiAwarenessContext([IntPtr](-4))
  function Get-Row($p) {
    $hw=$p.MainWindowHandle
    if($hw -eq [IntPtr]::Zero -or ![Win]::IsWindowVisible($hw) -or [Win]::IsIconic($hw)){return}
    $r=New-Object Win+Rect
    if(![Win]::GetWindowRect($hw,[ref]$r)){return}
    $width=$r.right-$r.left; $height=$r.bottom-$r.top
    if($width -lt 110 -or $height -lt 70){return}
    return @{id=$hw.ToInt64().ToString();pid=$p.Id;name=$p.MainWindowTitle;app=$p.ProcessName;x=$r.left;y=$r.top;w=$width;h=$height}
  }
  if($req.cmd -eq 'list'){
    $rows=@(Get-Process | ForEach-Object {try{Get-Row $_}catch{}})
    Result $rows
  }
  $proc=Get-Process -Id ([int]$req.pid) -ErrorAction Stop
  $row=Get-Row $proc
  if(!$row -or $row.id -ne $req.id){Fail '窗口已改变，请重新选择'}
  $win=$proc.MainWindowHandle
  if($req.cmd -eq 'info'){Result $row}
  if($req.cmd -eq 'activate'){
    $origin=[Win]::GetForegroundWindow()
    if($origin -ne $win){
      [void][Win]::SetForegroundWindow($win)
      for($i=0;$i -lt 14;$i++){
        $front=[Win]::GetForegroundWindow()
        if($front -eq $win){break}
        if($front -ne [IntPtr]::Zero -and $front -ne $origin){Fail '焦点已切换，操作已停止。'}
        if($i -eq 4 -and [Environment]::UserInteractive){
          # Use the existing UI Automation window, never Alt/Tab or simulated keys.
          $root=[System.Windows.Automation.AutomationElement]::FromHandle($win)
          if($root.Current.ProcessId -ne $proc.Id){Fail '窗口已改变，请重新选择'}
          try{$root.SetFocus()}catch{}
          if([Win]::GetForegroundWindow() -eq $origin){
            $cond=[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ControlTypeProperty,[System.Windows.Automation.ControlType]::Document)
            $docs=$root.FindAll([System.Windows.Automation.TreeScope]::Descendants,$cond)
            if($docs.Count -eq 1 -and !$docs[0].Current.IsOffscreen -and $docs[0].Current.IsKeyboardFocusable -and !$docs[0].Current.IsPassword -and [Win]::GetForegroundWindow() -eq $origin){
              try{$docs[0].SetFocus()}catch{}
            }
          }
        }
        Start-Sleep -Milliseconds 70
      }
    }
    if([Win]::GetForegroundWindow() -ne $win){
      if(![Environment]::UserInteractive -or [Win]::GetForegroundWindow() -eq [IntPtr]::Zero){Fail '此桌面无法确认前台窗口。请在已解锁的交互式桌面重试。'}
      Fail '目标窗口未到前台，请先切换到它，再试一次。'
    }
    $proc.Refresh()
    $fresh=Get-Row $proc
    if(!$fresh -or $fresh.id -ne $req.id -or [Win]::GetForegroundWindow() -ne $win){Fail '窗口已切换，未操作。'}
    Result $fresh
  }
  if($req.cmd -eq 'capture'){
    if($row.w*$row.h -gt 40000000){Fail '请先缩小窗口'}
    $src=New-Object Drawing.Bitmap($row.w,$row.h)
    $g=[Drawing.Graphics]::FromImage($src)
    $hdc=$g.GetHdc()
    try {$ok=[Win]::PrintWindow($win,$hdc,2)}finally{$g.ReleaseHdc($hdc);$g.Dispose()}
    if(!$ok){Fail '该窗口不支持单独捕获'}
    $s=[Math]::Min(1.0,1440.0/[Math]::Max($row.w,$row.h))
    $row.width=[int]($s*$row.w);$row.height=[int]($s*$row.h)
    $thumb=New-Object Drawing.Bitmap($src,$row.width,$row.height)
    $stream=New-Object IO.MemoryStream
    $thumb.Save($stream,[Drawing.Imaging.ImageFormat]::Jpeg)
    $row.base64=[Convert]::ToBase64String($stream.ToArray())
    $stream.Dispose();$src.Dispose();$thumb.Dispose()
    Result $row
  }
  $ui=[System.Windows.Automation.AutomationElement]
  if($req.cmd -eq 'ocr'){
    $root=$ui::FromHandle($win)
    $all=$root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
    $out=@()
    foreach($item in $all){
      try{
        $cur=$item.Current;$b=$cur.BoundingRectangle
        if(!$cur.Name -or $cur.IsPassword -or $cur.IsOffscreen -or $b.IsEmpty){continue}
        $ax=($b.X+$b.Width/2-$row.x)/$row.w;$ay=($b.Y+$b.Height/2-$row.y)/$row.h
        if($ax -gt 0 -and $ax -lt 1 -and $ay -gt 0 -and $ay -lt 1){$out+=@{x=$ax;y=$ay;text=$cur.Name}}
        if($out.Count -ge 200){break}
      }catch{}
    }
    Result $out
  }
  if($req.cmd -ne 'apply' -or $req.w -ne $row.w -or $req.h -ne $row.h -or [Win]::GetForegroundWindow() -ne $win){Fail '焦点或窗口已改变，已暂停'}
  if($req.x -le 0 -or $req.x -ge 1 -or $req.y -le 0 -or $req.y -ge 1){Fail '目标越界'}
  $x=[int]($row.x+$req.x*$row.w);$y=[int]($row.y+$req.y*$row.h)
  $element=$ui::FromPoint([Windows.Point]::new($x,$y))
  if($element.Current.ProcessId -ne $proc.Id -or $element.Current.IsPassword){Fail '目标被遮挡或属于受保护输入框'}
  if($req.action -eq 'type'){
    $pattern=$element.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
    $txt=[string]$req.text
    if($pattern.Current.IsReadOnly -or $pattern.Current.Value -or $txt.Length -gt 400 -or $txt -match '[\x00-\x1f]'){Fail '仅能写入空白普通输入框，请使用复制'}
    $pattern.SetValue($txt)
  }elseif($req.action -eq 'click' -or $req.action -eq 'scroll'){
    if(![Win]::SetCursorPos($x,$y) -or [Win]::GetForegroundWindow() -ne $win){Fail '目标焦点发生变化'}
    if($req.action -eq 'click'){
      [Win]::mouse_event(6,0,0,0,[UIntPtr]::Zero)
    }else{
      $dir=if($req.direction -eq 'up'){360}else{-360}
      [Win]::mouse_event(2048,0,0,$dir,[UIntPtr]::Zero)
    }
  }else{Fail '不支持该操作'}
  Result @{ok=$true}
} catch {Fail 'Windows 未能完成本步。请避免管理员窗口，或使用指引模式。'}
