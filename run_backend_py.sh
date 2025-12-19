#!/usr/bin/env bash
# Lance le backend Python (module `backend_py`) en s'assurant que la racine du projet
# est dans PYTHONPATH, ce qui permet d'exécuter depuis le dossier `backend/`.
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Use parameter expansion to avoid 'unbound variable' when PYTHONPATH is unset
export PYTHONPATH="$DIR/..:${PYTHONPATH:-}"
exec python -m backend_py.main "$@"
