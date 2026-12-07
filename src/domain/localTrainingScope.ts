const PREVIOUS_ACCOUNT_KEY = 'fitness-tracker:active-sync-account'
const LEGACY_OWNER_KEY = 'fitness-tracker:legacy-storage-owner'

export function resolveLocalTrainingScope(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  baseName: string,
  accountId?: string,
): string {
  // Keep the existing database and pending writes with its previous owner.
  const owner =
    storage.getItem(LEGACY_OWNER_KEY) || storage.getItem(PREVIOUS_ACCOUNT_KEY) || accountId
  if (!owner) return baseName

  storage.setItem(LEGACY_OWNER_KEY, owner)
  if (accountId === owner) return baseName
  return accountId ? `${baseName}:account:${accountId}` : `${baseName}:guest`
}
