import { describe, expect, it } from 'vitest'
import type { Friend, FriendRequest } from '@/lib/api/friends'
import { withoutFriends, withoutRequests } from '../friend-lists'

const friend = (friendshipId: string): Friend => ({
  friendshipId,
  id: `user-${friendshipId}`,
  name: friendshipId,
  avatar: '🦊',
  bestWpm: 20,
  totalGames: 3,
  lastPlayDate: null,
})

const request = (friendshipId: string, type: FriendRequest['type']): FriendRequest => ({
  friendshipId,
  type,
  user: {
    id: `user-${friendshipId}`,
    name: friendshipId,
    avatar: '🦊',
    email: `${friendshipId}@x.io`,
  },
  createdAt: '2026-01-01T00:00:00.000Z',
})

const ids = (items: { friendshipId: string }[]) => items.map((item) => item.friendshipId)

describe('withoutFriends', () => {
  it('AC-06: drops only the friendships that are gone and keeps the order', () => {
    const friends = [friend('a'), friend('b'), friend('c')]
    expect(ids(withoutFriends(friends, new Set(['b', 'unknown'])))).toEqual(['a', 'c'])
  })

  it('AC-06: matches the friendship id, not the user id', () => {
    expect(ids(withoutFriends([friend('a')], new Set(['user-a'])))).toEqual(['a'])
  })

  it('AC-06: does not mutate the input', () => {
    const friends = [friend('a'), friend('b')]
    const gone = new Set(['a'])
    withoutFriends(friends, gone)
    expect(ids(friends)).toEqual(['a', 'b'])
    expect([...gone]).toEqual(['a'])
  })
})

describe('withoutRequests', () => {
  const lists = () => ({
    received: [request('a', 'received'), request('b', 'received')],
    sent: [request('c', 'sent'), request('d', 'sent')],
  })

  it('AC-06: drops handled requests from both received and sent', () => {
    const result = withoutRequests(lists(), new Set(['a', 'd']))
    expect(ids(result.received)).toEqual(['b'])
    expect(ids(result.sent)).toEqual(['c'])
  })

  it('AC-06: keeps everything when nothing was handled', () => {
    expect(withoutRequests(lists(), new Set())).toEqual(lists())
  })

  it('AC-06: does not mutate the input', () => {
    const input = lists()
    withoutRequests(input, new Set(['a', 'c']))
    expect(input).toEqual(lists())
  })
})
