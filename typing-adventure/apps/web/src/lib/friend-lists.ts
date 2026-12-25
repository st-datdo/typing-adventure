import type { Friend, FriendRequest } from '@/lib/api/friends'

export interface RequestLists {
  received: FriendRequest[]
  sent: FriendRequest[]
}

export function withoutFriends(friends: Friend[], goneIds: ReadonlySet<string>): Friend[] {
  return friends.filter((f) => !goneIds.has(f.friendshipId))
}

export function withoutRequests(lists: RequestLists, goneIds: ReadonlySet<string>): RequestLists {
  const keep = (r: FriendRequest) => !goneIds.has(r.friendshipId)
  return { received: lists.received.filter(keep), sent: lists.sent.filter(keep) }
}
