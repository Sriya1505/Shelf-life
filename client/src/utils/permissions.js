import { ACTIVE_STATUSES, CLAIMABLE_STATUSES } from './constants';

/**
 * What the current user may do with an item. Mirrors the server rules so we
 * only show buttons that will work - the server still enforces everything.
 */
export function itemPermissions(item, user, myRole) {
  const me = user?._id;
  const isOwner = item.owner?._id === me;
  const isClaimer = item.claimedBy?._id === me;
  const isHouseholdOwner = myRole === 'owner';
  const active = ACTIVE_STATUSES.includes(item.status);

  return {
    isOwner,
    isClaimer,
    canClaim:
      !item.claimedBy &&
      CLAIMABLE_STATUSES.includes(item.status) &&
      (isOwner || item.isShared || item.status === 'Use soon'),
    canRelease: Boolean(item.claimedBy) && active && (isClaimer || isOwner),
    canShare: isOwner && active,
    canConsume: active && (isOwner || isClaimer),
    canEdit: active && (isOwner || isHouseholdOwner),
    canDelete: isOwner || isHouseholdOwner,
  };
}

/** "Already claimed by Priya" -> "Priya" */
export function claimerFromMessage(message = '') {
  const m = /^Already claimed by (.+)$/.exec(message);
  return m ? m[1] : null;
}
