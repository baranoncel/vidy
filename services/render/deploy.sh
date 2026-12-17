#!/usr/bin/env bash
# Builds the render image and deploys it as the Cloud Run job the app starts.
# Do not run until billing is enabled on the GCP project and the one-time
# setup below is done. Run from the repo root: services/render/deploy.sh
#
# One-time setup (project vidyai, region europe-west1):
#   gcloud services enable run.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com
#   gcloud artifacts repositories create vidy --repository-format=docker --location=europe-west1
#   gcloud auth configure-docker europe-west1-docker.pkg.dev
#   # Identity the job runs as (reads its secrets, nothing else):
#   gcloud iam service-accounts create vidy-render-job
#   # Identity the app uses to start executions (its JSON key is GCP_RENDER_SA_KEY):
#   gcloud iam service-accounts create vidy-render-starter
#   # Secrets the job reads (values typed in, never committed):
#   for s in RENDER_CALLBACK_SECRET R2_ACCOUNT_ID R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY; do
#     gcloud secrets create "$s" --replication-policy=automatic
#     read -rsp "$s: " v && printf %s "$v" | gcloud secrets versions add "$s" --data-file=- && echo
#     gcloud secrets add-iam-policy-binding "$s" \
#       --member="serviceAccount:vidy-render-job@vidyai.iam.gserviceaccount.com" --role=roles/secretmanager.secretAccessor
#   done
# After the first deploy, let the app start executions with overrides:
#   gcloud run jobs add-iam-policy-binding vidy-render --region=europe-west1 \
#     --member="serviceAccount:vidy-render-starter@vidyai.iam.gserviceaccount.com" --role=roles/run.developer
#   gcloud iam service-accounts keys create vidy-render-starter.json \
#     --iam-account=vidy-render-starter@vidyai.iam.gserviceaccount.com
#   # Put the file's contents (or base64 of it) in the app's GCP_RENDER_SA_KEY, then delete the file.
set -euo pipefail

PROJECT="${GCP_PROJECT:-vidyai}"
REGION="${GCP_REGION:-europe-west1}"
JOB="${RENDER_JOB:-vidy-render}"
APP_URL="${APP_URL:-https://vidy.ai}"
R2_BUCKET_NAME="${R2_BUCKET_NAME:-vidy}"
TAG="$(git rev-parse --short HEAD)"
IMAGE="${REGION}-docker.pkg.dev/${PROJECT}/vidy/render:${TAG}"

cd "$(git rev-parse --show-toplevel)"

# Cloud Run runs x86_64; a build on an ARM Mac must target it explicitly.
docker buildx build --platform linux/amd64 -f services/render/Dockerfile -t "$IMAGE" --push .

gcloud run jobs deploy "$JOB" \
  --project="$PROJECT" \
  --region="$REGION" \
  --image="$IMAGE" \
  --service-account="vidy-render-job@${PROJECT}.iam.gserviceaccount.com" \
  --memory=4Gi \
  --cpu=2 \
  --task-timeout=60m \
  --max-retries=0 \
  --tasks=1 \
  --parallelism=1 \
  --set-env-vars="APP_URL=${APP_URL},R2_BUCKET_NAME=${R2_BUCKET_NAME}" \
  --set-secrets="RENDER_CALLBACK_SECRET=RENDER_CALLBACK_SECRET:latest,R2_ACCOUNT_ID=R2_ACCOUNT_ID:latest,R2_ACCESS_KEY_ID=R2_ACCESS_KEY_ID:latest,R2_SECRET_ACCESS_KEY=R2_SECRET_ACCESS_KEY:latest"

echo "Deployed ${IMAGE} as job ${JOB} in ${REGION}."
