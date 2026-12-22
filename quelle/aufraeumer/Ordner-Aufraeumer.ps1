# Ordner-Aufräumer 1.0
# Sortiert lose Dateien in Unterordner: Bilder, Dokumente, Tabellen und so weiter. Vorhandene Ordner bleiben unberührt.
# Zeigt zuerst eine Vorschau und fragt nach. Löscht nichts und überschreibt nichts: Bei gleichem Namen wird _2, _3 ... angehängt.
# Jede Verschiebung steht in _Aufräumer\Protokoll_<Zeit>.csv, damit -Rueckgaengig den letzten Lauf zurücknehmen kann.
#
# Tidies loose files into subfolders. Shows a preview and asks first. Never deletes or overwrites. -Undo reverts the last run.
#
#   .\Ordner-Aufraeumer.ps1                        Downloads-Ordner / Downloads folder
#   .\Ordner-Aufraeumer.ps1 -Ordner D:\Ablage      anderer Ordner / another folder (-Path)
#   .\Ordner-Aufraeumer.ps1 -Vorschau              nur zeigen / preview only (-Preview)
#   .\Ordner-Aufraeumer.ps1 -Rueckgaengig          letzten Lauf zurücknehmen / undo last run (-Undo)
#   .\Ordner-Aufraeumer.ps1 -Sprache en            Sprache / language: de, en (-Language)

param(
    [Alias('Path')][string]$Ordner,
    [Alias('Preview')][switch]$Vorschau,
    [Alias('Undo')][switch]$Rueckgaengig,
    [Alias('Yes')][switch]$Ja,
    [Alias('Language')][ValidateSet('de', 'en')][string]$Sprache = $(if ((Get-UICulture).TwoLetterISOLanguageName -eq 'de') { 'de' } else { 'en' })
)

$ErrorActionPreference = 'Stop'
$en = $Sprache -eq 'en'
function T([string]$De, [string]$Englisch) { if ($en) { $Englisch } else { $De } }
function Ende([string]$Text, [string]$Farbe, [int]$Code) {
    Write-Host $Text -ForegroundColor $Farbe
    if (-not $Ja -and -not $Vorschau) { Read-Host (T 'Enter zum Schließen' 'Press Enter to close') | Out-Null }
    exit $Code
}

$sorten = @(
    @((T 'Bilder' 'Images'), '.png', '.jpg', '.jpeg', '.gif', '.bmp', '.svg', '.webp', '.tif', '.tiff', '.heic'),
    @((T 'Videos' 'Videos'), '.mp4', '.mov', '.avi', '.mkv', '.wmv', '.webm'),
    @((T 'Musik' 'Audio'), '.mp3', '.wav', '.flac', '.aac', '.ogg', '.m4a'),
    @((T 'Dokumente' 'Documents'), '.pdf', '.docx', '.doc', '.odt', '.rtf', '.txt', '.md', '.epub'),
    @((T 'Tabellen' 'Spreadsheets'), '.xlsx', '.xls', '.xlsm', '.csv', '.ods'),
    @((T 'Präsentationen' 'Slides'), '.pptx', '.ppt', '.odp'),
    @((T 'Archive' 'Archives'), '.zip', '.rar', '.7z', '.tar', '.gz'),
    @((T 'Programme' 'Programs'), '.exe', '.msi', '.msix')
)
$rest = T 'Sonstiges' 'Other'
$unfertig = '.crdownload', '.partial', '.part', '.download', '.tmp', '.lnk', '.url'   # laufende Downloads und Verknüpfungen bleiben liegen

# --- Ordner prüfen ---
if (-not $Ordner) { $Ordner = (New-Object -ComObject Shell.Application).NameSpace('shell:Downloads').Self.Path }
if (-not (Test-Path -LiteralPath $Ordner -PathType Container)) { Ende "$(T 'Ordner nicht gefunden' 'Folder not found'): $Ordner" Red 1 }
$Ordner = (Get-Item -LiteralPath $Ordner).FullName
$gesperrt = @($env:SystemRoot, $env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:ProgramData) | Where-Object { $_ }
$inSperre = $gesperrt | Where-Object { "$Ordner\".StartsWith("$_\", [StringComparison]::OrdinalIgnoreCase) }
if ($inSperre -or [IO.Path]::GetPathRoot($Ordner) -eq $Ordner -or $Ordner -eq $env:USERPROFILE) {
    Ende "$(T 'Hier räume ich nicht auf, das ist ein Systemordner oder ein ganzes Laufwerk' 'Not tidying here, this is a system folder or a whole drive'): $Ordner" Red 1
}
$ablage = Join-Path $Ordner (T '_Aufräumer' '_Tidy')

function Freier-Pfad([string]$Dir, [string]$Name) {
    $b = [IO.Path]::GetFileNameWithoutExtension($Name); $e = [IO.Path]::GetExtension($Name); $n = 1; $p = Join-Path $Dir $Name
    while ((Test-Path -LiteralPath $p) -or $vergeben.ContainsKey($p.ToLower())) { $n++; $p = Join-Path $Dir "${b}_$n$e" }
    $vergeben[$p.ToLower()] = $true
    $p
}

# --- Plan aufstellen ---
$vergeben = @{}; $plan = @(); $protokoll = $null
if ($Rueckgaengig) {
    $protokoll = Get-ChildItem -LiteralPath $Ordner -Directory | Where-Object { '_Aufräumer', '_Tidy' -contains $_.Name } |
        ForEach-Object { Get-ChildItem -LiteralPath $_.FullName -Filter 'Protokoll_*.csv' -File } | Sort-Object Name | Select-Object -Last 1
    if (-not $protokoll) { Ende (T 'Kein Lauf gefunden, den ich zurücknehmen könnte.' 'No run found to undo.') Yellow 0 }
    foreach ($z in Import-Csv -LiteralPath $protokoll.FullName -Delimiter ';' -Encoding UTF8) {
        $von = Join-Path $Ordner $z.Nach
        if (Test-Path -LiteralPath $von) { $plan += [pscustomobject]@{ Von = $von; Nach = (Freier-Pfad $Ordner $z.Von) } }
    }
} else {
    foreach ($f in Get-ChildItem -LiteralPath $Ordner -File | Sort-Object Name) {
        $endung = $f.Extension.ToLower()
        if ($unfertig -contains $endung -or $f.FullName -eq $PSCommandPath) { continue }
        $ziel = $rest
        foreach ($s in $sorten) { if ($s[1..($s.Count - 1)] -contains $endung) { $ziel = $s[0]; break } }
        $plan += [pscustomobject]@{ Von = $f.FullName; Nach = (Freier-Pfad (Join-Path $Ordner $ziel) $f.Name) }
    }
}

# --- Vorschau ---
$kurz = { param($p) $p.Substring($Ordner.TrimEnd('\').Length + 1) }
Write-Host "`n$(T 'Ordner-Aufräumer' 'Folder Tidy'): $Ordner`n" -ForegroundColor Cyan
foreach ($g in $plan | Group-Object { Split-Path $_.Nach } | Sort-Object Name) {
    Write-Host "  $(if ($g.Name -eq $Ordner.TrimEnd('\')) { T 'Zurück in den Ordner' 'Back to the folder' } else { Split-Path $g.Name -Leaf }) ($($g.Count))" -ForegroundColor Yellow
    foreach ($m in $g.Group) {
        $alt = Split-Path $m.Von -Leaf; $neu = Split-Path $m.Nach -Leaf
        Write-Host "    $alt$(if ($alt -ne $neu) { " -> $neu" })"
    }
}
if (-not $plan -and -not $Ja -and -not $Vorschau -and -not $Rueckgaengig -and (Test-Path (Join-Path $ablage 'Protokoll_*.csv'))) {
    Write-Host (T 'Alles aufgeräumt, nichts zu tun.' 'All tidy, nothing to do.') -ForegroundColor Green
    if ((Read-Host (T 'Enter zum Schließen, z nimmt den letzten Lauf zurück' 'Press Enter to close, z undoes the last run')) -match '^[zZ]') { & $PSCommandPath -Ordner $Ordner -Sprache $Sprache -Rueckgaengig }
    exit 0
}
if (-not $plan) { Ende (T 'Alles aufgeräumt, nichts zu tun.' 'All tidy, nothing to do.') Green 0 }
Write-Host "`n$(T 'Dateien' 'Files'): $(@($plan).Count)" -ForegroundColor Cyan
if ($Vorschau) { exit 0 }
if (-not $Ja -and (Read-Host (T 'Verschieben? (j/n)' 'Move them? (y/n)')) -notmatch '^[jJyY]') { Ende (T 'Abgebrochen, nichts geändert.' 'Cancelled, nothing changed.') Yellow 0 }

# --- Verschieben ---
$fertig = @(); $offen = 0
foreach ($m in $plan) {
    try {
        [IO.Directory]::CreateDirectory((Split-Path $m.Nach)) | Out-Null
        [IO.File]::Move($m.Von, $m.Nach)   # bricht ab, wenn es das Ziel schon gibt
        $fertig += [pscustomobject]@{ Von = (& $kurz $m.Von); Nach = (& $kurz $m.Nach) }
    } catch {
        $offen++; Write-Host "  $(T 'Bleibt liegen' 'Left in place'): $(& $kurz $m.Von) ($($_.Exception.GetBaseException().Message))" -ForegroundColor Red
    }
}
if ($Rueckgaengig) {
    if (-not $offen) { Rename-Item -LiteralPath $protokoll.FullName ($protokoll.Name -replace '^Protokoll_', 'Zurueck_') }
} elseif ($fertig) {
    [IO.Directory]::CreateDirectory($ablage) | Out-Null
    $fertig | Export-Csv -LiteralPath (Join-Path $ablage "Protokoll_$(Get-Date -Format 'yyyyMMdd_HHmmss_fff').csv") -NoTypeInformation -Encoding UTF8 -Delimiter ';'
}
$bilanz = "$(@($fertig).Count) $(T 'verschoben' 'moved'), $offen $(T 'liegen geblieben' 'left in place')."
if ($fertig -and -not $Ja -and -not $Rueckgaengig) {
    Write-Host $bilanz -ForegroundColor Green
    if ((Read-Host (T 'Enter zum Schließen, z nimmt alles zurück' 'Press Enter to close, z undoes everything')) -match '^[zZ]') { & $PSCommandPath -Ordner $Ordner -Sprache $Sprache -Rueckgaengig }
    exit $(if ($offen) { 1 } else { 0 })
}
Ende $bilanz Green $(if ($offen) { 1 } else { 0 })
