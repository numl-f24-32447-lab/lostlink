# LostLink case ownership + workflow test. Creates a real case: development database only.
# Reads logins from test-roles.ps1, so keep both files in the server folder.
$base = "http://localhost:5000/api"
$src = Get-Content "$PSScriptRoot\test-roles.ps1" -Raw
Invoke-Expression ([regex]::Match($src, '(?s)\$accounts = @\{.*?\r?\n\}').Value)
$accounts.reporterB = @("reporter2@test.com", "Test@1234")

function Call($method, $path, $token, $data) {
  $p = @{ Uri = "$base$path"; Method = $method; UseBasicParsing = $true; Headers = @{} }
  if ($token) { $p.Headers.Authorization = "Bearer $token" }
  if ($data) { $p.Body = ($data | ConvertTo-Json); $p.ContentType = "application/json" }
  try {
    $r = Invoke-WebRequest @p
    [pscustomobject]@{ Code = [int]$r.StatusCode; Json = ($r.Content | ConvertFrom-Json); Error = "" }
  } catch {
    [pscustomobject]@{ Code = [int]$_.Exception.Response.StatusCode.value__; Json = $null; Error = $_.ErrorDetails.Message }
  }
}

function Login($role) {
  $r = Call Post "/auth/login" $null @{ email = $accounts[$role][0]; password = $accounts[$role][1] }
  @($r.Json.token, $r.Json.accessToken, $r.Json.data.token, $r.Json.data.accessToken) | Where-Object { $_ } | Select-Object -First 1
}

# Create Reporter B if needed
if (-not (Login "reporterB")) {
  foreach ($field in "fullName","full_name","name") {
    $r = Call Post "/auth/register" $null @{ $field = "Reporter Two"; email = $accounts.reporterB[0]; password = $accounts.reporterB[1]; role = "family_reporter" }
    if ($r.Code -lt 300) { break }
  }
}

$t = @{}
foreach ($role in "family_reporter","reporterB","volunteer","org_partner","case_officer") {
  $t[$role] = Login $role
  if (-not $t[$role]) { Write-Error "Login failed for $role"; return }
}
$A = $t.family_reporter; $B = $t.reporterB

$new = Call Post "/cases" $A @{ full_name = "Ownership Test"; last_seen_at = "2026-01-01T10:00:00Z"; last_seen_city = "Testville"; last_seen_area = "Center"; gender = "male"; age = 30; height_cm = 170; hair_color = "black"; eye_color = "brown"; marks = "none"; clothing = "blue shirt"; lat = 33.6; lng = 73.0; description = "test case" }
$id = $new.Json.data.id
if (-not $id) { Write-Error "Could not create case: $($new.Code) $($new.Error)"; return }
"Created case $id"

$script:results = @()
function Check($name, $expected, $method, $path, $token, $data) {
  $r = Call $method $path $token $data
  $script:results += [pscustomobject]@{
    Result = $(if ($r.Code -eq $expected) { "PASS" } else { "FAIL" })
    Test = $name; Expected = $expected; Got = $r.Code
  }
}

$c = "/cases/$id"
# Other users must not reach Reporter A's case
Check "B views A's case"        403 Get    $c $B
Check "B edits A's case"        403 Patch  $c $B @{ description = "changed by B" }
Check "B deletes A's case"      403 Delete $c $B
Check "B views timeline"        403 Get    "$c/timeline" $B
Check "B views photos"          403 Get    "$c/photos" $B
Check "B views updates"         403 Get    "$c/updates" $B
Check "B submits A's case"      403 Patch  "$c/status" $B @{ status = "pending_verification" }
Check "Volunteer views case"    403 Get    $c $t.volunteer
Check "Partner views case"      403 Get    $c $t.org_partner

$list = Call Get "/cases?limit=50" $B
$leak = @($list.Json.data | Where-Object { $_.id -eq $id }).Count
$script:results += [pscustomobject]@{ Result = $(if ($list.Code -eq 200 -and $leak -eq 0) { "PASS" } else { "FAIL" }); Test = "A's case hidden from B's list"; Expected = 200; Got = $list.Code }

# Owner and officer rules, then the workflow
Check "A views own case"        200 Get    $c $A
Check "A edits own draft"       200 Patch  $c $A @{ description = "edited by A" }
Check "A reads internal notes"  403 Get    "$c/notes" $A
Check "A self-verifies"         409 Patch  "$c/status" $A @{ status = "verified" }
Check "Officer views case"      200 Get    $c $t.case_officer
Check "Officer deletes case"    403 Delete $c $t.case_officer
Check "A submits case"          200 Patch  "$c/status" $A @{ status = "pending_verification" }
Check "A edits after submit"    409 Patch  $c $A @{ description = "late edit" }
Check "A deletes after submit"  403 Delete $c $A
Check "Officer verifies"        200 Patch  "$c/status" $t.case_officer @{ status = "verified" }
Check "Officer activates"       200 Patch  "$c/status" $t.case_officer @{ status = "active" }
Check "B views active case"     403 Get    $c $B

$script:results | Format-Table -AutoSize
$script:results | Group-Object Result | Format-Table Name, Count

