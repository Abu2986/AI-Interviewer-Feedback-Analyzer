Get-Content ".env" | ForEach-Object {
    if ($_ -and !$_.StartsWith("#")) {
        $parts = $_ -split "=", 2
        if ($parts.Count -eq 2) {
            [System.Environment]::SetEnvironmentVariable(
                $parts[0].Trim(),
                $parts[1].Trim(),
                "Process"
            )
        }
    }
}

Write-Host "API KEY FOUND: $($env:AI_INTEGRATIONS_OPENAI_API_KEY.Length)"

cd artifacts\api-server
pnpm run start