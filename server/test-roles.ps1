# LostLink role access test. Use on a development database only.
$base = "http://localhost:5000/api"
# If your IDs are numbers, set this to "999999"
$id = "00000000-0000-0000-0000-000000000000"

# Fill in your test accounts (do not commit real passwords). "pending" = unapproved case officer.
$accounts = @{
  family_reporter = @("reporter@test.com",    "Test@1234")
  volunteer       = @("volunteer@test.com", "Test@1234")
  case_officer    = @("officer@test.com",   "Test@1234")
  org_partner     = @("partner1@test.com",   "Test@1234")
  admin           = @("admin@lostlink.com", "Admin@12345")
  pending         = @("pendingofficer@test.com",   "Test@1234")
}

# Rule: PUBLIC = anyone, AUTH = any login, VERIFIED = any approved user, otherwise listed roles.
# STAFF is assumed to be case_officer + admin. Check your STAFF constant.
$S = "case_officer,admin"
$routes = @"
GET /health PUBLIC
GET /auth/me AUTH
GET /public/cases PUBLIC
GET /public/cases/NOREF PUBLIC
GET /public/cases/NOREF/qr PUBLIC
GET /reports/public-stats PUBLIC
POST /sightings/case/NOREF PUBLIC
GET /notifications AUTH
PATCH /notifications/{id}/read AUTH
GET /organizations AUTH
GET /organizations/mine AUTH
POST /organizations org_partner
PATCH /organizations/{id}/verification admin
GET /users admin
GET /users/pending admin
PATCH /users/{id}/verification admin
PATCH /users/{id}/active admin
PATCH /users/{id}/org admin
DELETE /users/{id} admin
GET /audit/logs admin
GET /audit/data-access admin
GET /cases VERIFIED
POST /cases family_reporter,org_partner
GET /cases/{id} VERIFIED
PATCH /cases/{id} VERIFIED
DELETE /cases/{id} VERIFIED
GET /cases/{id}/timeline VERIFIED
GET /cases/{id}/duplicates $S
POST /cases/{id}/watch VERIFIED
DELETE /cases/{id}/watch VERIFIED
POST /cases/{id}/photos VERIFIED
GET /cases/{id}/photos VERIFIED
POST /cases/{id}/notes $S
GET /cases/{id}/notes $S
POST /cases/{id}/updates $S
GET /cases/{id}/updates VERIFIED
PATCH /cases/{id}/status VERIFIED
POST /flags VERIFIED
GET /flags case_officer,admin
PATCH /flags/{id} case_officer,admin
POST /referrals org_partner
GET /referrals org_partner
PATCH /referrals/{id} org_partner
GET /reports/dashboard VERIFIED
GET /reports/case-summary/{id} $S
GET /reports/sighting-turnaround $S
GET /reports/cases-analytics $S
POST /cases/{id}/located $S
POST /cases/{id}/reunification/start $S
POST /cases/{id}/reunification/complete $S
POST /cases/{id}/attachments VERIFIED
GET /cases/{id}/attachments VERIFIED
GET /attachments/{id}/download VERIFIED
GET /map VERIFIED
GET /stats/resolution $S
GET /reports/org-workload admin,org_partner
GET /sightings case_officer,admin,volunteer
GET /sightings/{id} VERIFIED
PATCH /sightings/{id}/status $S
POST /sightings/{id}/info-request $S
POST /sightings/info-requests/{id}/respond VERIFIED
DELETE /sightings/{id} $S
POST /tasks org_partner
GET /tasks volunteer,org_partner,admin
PATCH /tasks/{id}/status volunteer
"@ -split "`r?`n"

# Log in
$tokens = @{ anonymous = $null }
foreach ($role in $accounts.Keys) {
  try {
    $body = @{ email = $accounts[$role][0]; password = $accounts[$role][1] } | ConvertTo-Json
    $r = Invoke-RestMethod "$base/auth/login" -Method Post -ContentType "application/json" -Body $body
    $t = @($r.token, $r.accessToken, $r.data.token, $r.data.accessToken) | Where-Object { $_ } | Select-Object -First 1
    if ($t) { $tokens[$role] = $t } else { Write-Warning "$role : no token found in login response" }
  } catch { Write-Warning "$role : login failed, skipping" }
}

$results = foreach ($line in $routes) {
  $method, $path, $rule = $line.Trim() -split " "
  $path = $path.Replace("{id}", $id)
  foreach ($role in $tokens.Keys) {
    $allowed = switch ($rule) {
      "PUBLIC"   { $true }
      "AUTH"     { $role -ne "anonymous" }
      "VERIFIED" { $role -ne "anonymous" -and $role -ne "pending" }
      default    { ($rule -split ",") -contains $role }
    }
    $p = @{ Uri = "$base$path"; Method = $method; UseBasicParsing = $true; Headers = @{} }
    if ($tokens[$role]) { $p.Headers.Authorization = "Bearer $($tokens[$role])" }
    if ($method -eq "POST" -or $method -eq "PATCH") { $p.Body = "{}"; $p.ContentType = "application/json" }
    try { $code = [int](Invoke-WebRequest @p).StatusCode }
    catch { $code = [int]$_.Exception.Response.StatusCode.value__ }

    $blocked = $code -eq 401 -or $code -eq 403
    if ($code -eq 0 -or $code -ge 500) { $result = "ERROR" }
    elseif ($code -eq 429) { $result = "RATE-LIMITED" }
    elseif ($allowed -ne $blocked) { $result = "PASS" }
    else { $result = "FAIL" }

    [pscustomobject]@{ Result = $result; Role = $role; Method = $method; Path = $path; Status = $code; ShouldAllow = $allowed }
  }
}

$results | Where-Object { $_.Result -ne "PASS" } | Format-Table -AutoSize
$results | Group-Object Result | Format-Table Name, Count
$results | Export-Csv .\role-test-results.csv -NoTypeInformation
