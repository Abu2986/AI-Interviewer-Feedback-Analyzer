$env:DATABASE_URL="postgresql://postgres:Abumotalib@localhost:5432/postgres"
$env:AI_INTEGRATIONS_OPENAI_BASE_URL="https://api.openai.com/v1"
$env:AI_INTEGRATIONS_OPENAI_API_KEY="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"
$env:PORT="5000"
cd artifacts\api-server
pnpm run start