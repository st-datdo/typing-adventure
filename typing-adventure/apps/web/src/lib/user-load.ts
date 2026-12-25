type Load = (userId: string, isCurrent: () => boolean) => Promise<boolean>

interface Entry {
  userId: string
  loaded: boolean
  promise: Promise<void>
}

export interface UserLoad {
  run: (userId: string) => Promise<void>
  isLoaded: (userId: string) => boolean
  invalidate: () => void
}

const userLoads: UserLoad[] = []

async function succeeds(load: Load, userId: string, isCurrent: () => boolean): Promise<boolean> {
  try {
    return await load(userId, isCurrent)
  } catch {
    return false
  }
}

export function createUserLoad(load: Load): UserLoad {
  let entry: Entry | null = null

  const start = (userId: string): Promise<void> => {
    const own: Entry = { userId, loaded: false, promise: Promise.resolve() }
    entry = own
    const isCurrent = () => entry === own
    own.promise = succeeds(load, userId, isCurrent).then((ok) => {
      if (!isCurrent()) return
      if (ok) own.loaded = true
      else entry = null
    })
    return own.promise
  }

  const userLoad: UserLoad = {
    run: (userId) => (entry?.userId === userId ? entry.promise : start(userId)),
    isLoaded: (userId) => entry?.userId === userId && entry.loaded,
    invalidate: () => {
      entry = null
    },
  }
  userLoads.push(userLoad)
  return userLoad
}

export function invalidateUserLoads(): void {
  userLoads.forEach((userLoad) => userLoad.invalidate())
}
