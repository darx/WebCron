#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT_DIR}"

ACTION="${1:-all}"

PUBLISH_CHROME="${PUBLISH_CHROME:-1}"
PUBLISH_FIREFOX="${PUBLISH_FIREFOX:-1}"
FIREFOX_CHANNEL="${FIREFOX_CHANNEL:-listed}"
CWS_PUBLISH_TARGET="${CWS_PUBLISH_TARGET:-default}"

log() {
  printf '[publish] %s\n' "$*"
}

require_file() {
  local path="$1"
  if [[ ! -f "${path}" ]]; then
    echo "Required file not found: ${path}" >&2
    exit 1
  fi
}

build_packages() {
  if [[ "${INSTALL_DEPS:-0}" == "1" ]]; then
    log "Installing dependencies via npm ci"
    npm ci
  fi

  log "Building Chrome + Firefox outputs"
  npm run build:firefox

  log "Creating zip packages"
  rm -f chrome-extension.zip firefox-extension.zip
  (
    cd build
    zip -r ../chrome-extension.zip . >/dev/null
  )
  (
    cd build-firefox
    zip -r ../firefox-extension.zip . >/dev/null
  )
  log "Created chrome-extension.zip and firefox-extension.zip"
}

publish_chrome() {
  if [[ "${PUBLISH_CHROME}" != "1" ]]; then
    log "Skipping Chrome publish (PUBLISH_CHROME=${PUBLISH_CHROME})"
    return
  fi

  require_file "chrome-extension.zip"

  : "${CWS_EXTENSION_ID:?CWS_EXTENSION_ID is required}"
  : "${CWS_ACCESS_TOKEN:?CWS_ACCESS_TOKEN is required}"

  log "Uploading package to Chrome Web Store item ${CWS_EXTENSION_ID}"
  curl --fail-with-body \
    --request PUT \
    --header "Authorization: Bearer ${CWS_ACCESS_TOKEN}" \
    --header "x-goog-api-version: 2" \
    --header "Content-Type: application/zip" \
    --data-binary @chrome-extension.zip \
    "https://www.googleapis.com/upload/chromewebstore/v1.1/items/${CWS_EXTENSION_ID}"

  log "Publishing Chrome Web Store item ${CWS_EXTENSION_ID} (target=${CWS_PUBLISH_TARGET})"
  curl --fail-with-body \
    --request POST \
    --header "Authorization: Bearer ${CWS_ACCESS_TOKEN}" \
    --header "x-goog-api-version: 2" \
    --header "Content-Length: 0" \
    "https://www.googleapis.com/chromewebstore/v1.1/items/${CWS_EXTENSION_ID}/publish?publishTarget=${CWS_PUBLISH_TARGET}"
}

publish_firefox() {
  if [[ "${PUBLISH_FIREFOX}" != "1" ]]; then
    log "Skipping Firefox publish (PUBLISH_FIREFOX=${PUBLISH_FIREFOX})"
    return
  fi

  if [[ ! -d "build-firefox" ]]; then
    echo "Required directory not found: build-firefox" >&2
    exit 1
  fi
  require_file "build-firefox/manifest.json"

  : "${AMO_JWT_ISSUER:?AMO_JWT_ISSUER is required}"
  : "${AMO_JWT_SECRET:?AMO_JWT_SECRET is required}"

  local metadata_file="${AMO_METADATA_FILE:-.amo-metadata.json}"
  local args=(
    --source-dir build-firefox
    --channel "${FIREFOX_CHANNEL}"
    --api-key "${AMO_JWT_ISSUER}"
    --api-secret "${AMO_JWT_SECRET}"
    --artifacts-dir web-ext-artifacts
  )

  if [[ -f "${metadata_file}" ]]; then
    log "Using AMO metadata file: ${metadata_file}"
    args+=(--amo-metadata "${metadata_file}")
  fi

  log "Signing/submitting Firefox extension (channel=${FIREFOX_CHANNEL})"
  npx --yes web-ext sign "${args[@]}"
}

case "${ACTION}" in
  build)
    build_packages
    ;;
  publish-chrome)
    publish_chrome
    ;;
  publish-firefox)
    publish_firefox
    ;;
  all)
    build_packages
    publish_chrome
    publish_firefox
    ;;
  *)
    echo "Unknown action: ${ACTION}" >&2
    echo "Usage: scripts/publish-extensions.sh [build|publish-chrome|publish-firefox|all]" >&2
    exit 1
    ;;
esac
