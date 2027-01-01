#!/usr/bin/env bash
#
# Copies the production data into the PPE database, to test without touching the real data.
# Both databases live in the same Render Postgres. Production is only read.
# Everything in the PPE database is REPLACED.
# Bank transactions are copied too, but not the access to the banks.
#
# Run it in a codespace, see "PPE" in README.md:
#
#   bash scripts/copy-to-ppe.sh
#
# It asks for the address of the production database, and stores it nowhere.

set -euo pipefail

PPE_DB=min_fin_ppe

fail() {
  echo "ERROR: $*" >&2
  exit 1
}

# --- address ---

read -rsp 'External Database URL of production, from Render > min-fin-db > Connect > External: ' PROD_URL
echo

[[ $PROD_URL =~ ^(postgres(ql)?://[^/]+/)([^/?]+)(\?.*)?$ ]] ||
  fail 'this is not a database address like postgresql://user:password@host/name'
PROD_DB=${BASH_REMATCH[3]}
PPE_URL=${BASH_REMATCH[1]}$PPE_DB${BASH_REMATCH[4]}

[[ $PROD_DB != "$PPE_DB" ]] || fail 'this is the address of the PPE database, not of production'

# --- tools: pg_dump must be at least as new as the server ---

install_tools() {
  echo "Installing the Postgres $1 tools..."
  sudo apt-get update -qq
  sudo apt-get install -yqq postgresql-common
  sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
  sudo apt-get install -yqq "postgresql-client-$1"
}

command -v psql > /dev/null || install_tools 18

# this is the first connection, so it's also where a blocked address shows up
VERSION=$(psql "$PROD_URL" -XAtc 'show server_version_num') ||
  fail "can't connect. Is this address allowed in Render > min-fin-db > Info > Networking?"
MAJOR=$((VERSION / 10000))

if [[ -d /usr/lib/postgresql/$MAJOR/bin ]]; then
  PATH=/usr/lib/postgresql/$MAJOR/bin:$PATH
fi
if [[ ! $(pg_dump --version) =~ \)\ $MAJOR\. ]]; then
  install_tools "$MAJOR"
  PATH=/usr/lib/postgresql/$MAJOR/bin:$PATH
fi

# --- confirmation ---

prod() { psql "$PROD_URL" -XAtq -v ON_ERROR_STOP=1 "$@"; }
ppe() { psql "$PPE_URL" -XAtq -v ON_ERROR_STOP=1 "$@"; }

[[ $(prod -c "select to_regclass('public.pgmigrations') is not null") == t ]] ||
  fail "\"$PROD_DB\" has no Min-Fin data"
# the app needs this extension for new ids; it has to be in the same schema
EXT_SCHEMA=$(prod -c "select n.nspname from pg_extension e join pg_namespace n on n.oid = e.extnamespace where e.extname = 'uuid-ossp'")
[[ -n $EXT_SCHEMA ]] || fail "\"$PROD_DB\" has no uuid-ossp extension"

if [[ $(prod -c "select count(*) from pg_database where datname = '$PPE_DB'") == 0 ]]; then
  echo "\"$PPE_DB\" doesn't exist yet and will be created with a copy of \"$PROD_DB\"."
else
  echo "Everything in \"$PPE_DB\" will be REPLACED with a copy of \"$PROD_DB\"."
fi
read -rp 'Continue? [y/N] ' ANSWER
[[ $ANSWER == [yY] ]] || fail 'cancelled, nothing was changed'

# --- copy ---

trap 'echo "ERROR: stopped halfway. Production was only read. Run this again to complete the PPE database." >&2' ERR
echo 'Copying...'
# "force" disconnects a running PPE app
prod -c "drop database if exists $PPE_DB with (force)" -c "create database $PPE_DB"
ppe -c "create schema if not exists \"$EXT_SCHEMA\"" -c "create extension \"uuid-ossp\" schema \"$EXT_SCHEMA\""
pg_dump -Fc --no-acl --no-owner -t 'public.*' "$PROD_URL" |
  pg_restore --single-transaction --no-acl --no-owner -d "$PPE_URL"
# PPE must not reach real banks. The tokens are encrypted with a secret that PPE doesn't have, but it doesn't need them
HAS_BANKS=$(ppe -c "select to_regclass('public.bank_connections') is not null")
if [[ $HAS_BANKS == t ]]; then
  ppe -c "update bank_connections set access_token = ''"
fi

trap - ERR

# --- compare every row ---

echo 'Comparing...'
# comments and the \restrict lines differ in every export, and the access to the banks was removed
fingerprint() {
  pg_dump -a -t 'public.*' --exclude-table-data='public.bank_connections' "$1" | grep -vE '^(--|\\restrict|\\unrestrict|$)' | LC_ALL=C sort | sha256sum
}
PROD_SUM=$(fingerprint "$PROD_URL")
PPE_SUM=$(fingerprint "$PPE_URL")
[[ $PROD_SUM == "$PPE_SUM" ]] ||
  fail 'the copy differs. If production was used in the meantime that is normal, otherwise run this again.'

echo "Done: \"$PPE_DB\" is the same as \"$PROD_DB\" except for the access to banks, $(ppe -c 'select count(*) from transactions') transactions."
echo 'Restart or deploy the PPE app, so that it applies the database updates of its branch.'
