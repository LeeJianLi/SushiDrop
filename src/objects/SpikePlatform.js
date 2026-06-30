import Platform from './Platform.js';

// ---------------------------------------------------------------------------
// Spike platform: a decoy. It looks like a real platform but is NEVER landable,
// so any player who hops onto it drops straight through. It is placed only in
// otherwise-empty slots and is kept out of the connectivity graph, so it never
// blocks a guaranteed path — it just punishes a careless hop.
// ---------------------------------------------------------------------------
export default class SpikePlatform extends Platform {
  get textureKey() {
    return 'platform_spikes';
  }

  // Pure trap — there is never a moment it can be stood on.
  isLandable() {
    return false;
  }
}
