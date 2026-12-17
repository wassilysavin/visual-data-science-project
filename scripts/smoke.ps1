using namespace System.Windows.Automation

param([string]$Executable = 'release\VisualDecisions.exe')

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$sessions = (Get-Content "$PSScriptRoot\..\data\dashboard.json" -Raw | ConvertFrom-Json).sessions
$mouse = @($sessions.mouse | Sort-Object -Unique)[0]
$total = 0
$subset = 0
foreach ($session in $sessions) {
    $total += $session.trials.Count
    if ($session.mouse -eq $mouse) { $subset += $session.trials.Count }
}
if ($subset -le 0 -or $subset -ge $total) { throw 'Invalid mouse coverage' }

function Wait-Element([string]$Name, [switch]$Button) {
    $match = [PropertyCondition]::new([AutomationElement]::NameProperty, $Name)
    $until = [DateTime]::UtcNow.AddSeconds(25)
    do {
        $app.Refresh()
        if ($app.HasExited) { throw "Application exited with code $($app.ExitCode)" }
        if ($app.MainWindowHandle -ne [IntPtr]::Zero) {
            $window = [AutomationElement]::FromHandle($app.MainWindowHandle)
            foreach ($item in $window.FindAll([TreeScope]::Descendants, $match)) {
                if (!$Button -or $item.Current.ControlType -eq [ControlType]::Button) { return $item }
            }
        }
        Start-Sleep -Milliseconds 300
    } while ([DateTime]::UtcNow -lt $until)
    if ($window) {
        $names = $window.FindAll([TreeScope]::Descendants, [Condition]::TrueCondition) |
            ForEach-Object { $_.Current.Name } | Where-Object { $_ } | Select-Object -First 40
    }
    throw "Missing '$Name' in '$($app.MainWindowTitle)'. Found $($names -join ', ')"
}

function Invoke-Button([string]$Name) {
    $button = Wait-Element $Name -Button
    $pattern = $null
    if ($button.TryGetCurrentPattern([InvokePattern]::Pattern, [ref]$pattern)) {
        $pattern.Invoke()
    } else {
        $button.GetCurrentPattern([TogglePattern]::Pattern).Toggle()
    }
}

$app = Start-Process -FilePath (Resolve-Path $Executable).Path -WorkingDirectory $env:TEMP -PassThru
try {
    $all = $total.ToString('N0', [cultureinfo]'en-US')
    $filtered = $subset.ToString('N0', [cultureinfo]'en-US')
    $null = Wait-Element $all
    $window = [AutomationElement]::FromHandle($app.MainWindowHandle)
    $buttons = [PropertyCondition]::new([AutomationElement]::ControlTypeProperty, [ControlType]::Button)
    $charts = @($window.FindAll([TreeScope]::Descendants, $buttons) |
        Where-Object { $_.Current.Name -like 'Expand *' })
    if ($charts.Count -ne 4) { throw "Expected four chart controls, found $($charts.Count)" }
    "Commit $env:GITHUB_SHA | $($app.MainWindowTitle) | 4 chart controls"
    Invoke-Button $mouse
    $null = Wait-Element $filtered
    Invoke-Button 'Reset'
    $null = Wait-Element $all
    "All $total | $mouse $subset | reset $total"
} finally {
    if (!$app.HasExited) {
        $null = $app.CloseMainWindow()
        if (!$app.WaitForExit(5000)) { $app.Kill() }
    }
}
