# Resolve only the two public upstream refs. Credentials never go to archive hosts.
resolve_revision() {
  local project="$1" branch="$2" pinned="$3" revision response
  local -a auth=()
  if [[ -n "$pinned" ]]; then
    revision="$pinned"
  else
    if [[ -n "${GH_TOKEN:-}" ]]; then
      auth=(-H "Authorization: Bearer $GH_TOKEN")
    fi
    if response=$(curl -fsS --retry 2 --connect-timeout 15 --max-time 45 "${auth[@]}" \
        -H 'Accept: application/vnd.github.sha' \
        "https://api.github.com/repos/keiyoushi/$project/commits/$branch") &&
        revision=$(printf '%s' "$response" | python -c '
import sys, json, re
s=sys.stdin.read().strip()
try:
    sha=json.loads(s)["sha"] if s.startswith("{") else s
    if not re.fullmatch("[a-f0-9]{40}",sha): sys.exit(1)
    print(sha)
except (ValueError, TypeError, KeyError):
    sys.exit(1)'); then
      :
    else
      echo "GitHub API unavailable for $project/$branch, trying git ls-remote" >&2
      revision=$(GIT_TERMINAL_PROMPT=0 git ls-remote --exit-code "https://github.com/keiyoushi/$project.git" "refs/heads/$branch" | cut -f1) || return 1
    fi
  fi
  [[ "$revision" =~ ^[a-f0-9]{40}$ ]] || { echo "Invalid revision for $project/$branch" >&2; return 1; }
  printf '%s\n' "$revision"
}
