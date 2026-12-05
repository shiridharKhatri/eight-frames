export const POSE_COLLECTIONS = {
  classic: {
    name: 'Classic',
    poses: [
      'The classic smile.',
      'Look away, like nobody is watching.',
      'Make a peace sign.',
      'A little laugh.',
      'Look surprised.',
      'Your best serious face.',
      'Be silly.',
      'One for the memories.',
    ],
  },
  friends: {
    name: 'Best friends',
    poses: [
      'Squeeze in. Closer.',
      'Point at each other.',
      'Whisper a secret.',
      'Matching faces, go.',
      'Pretend you just met.',
      'Cheek to cheek.',
      'The worst dance move you know.',
      'Group hug for the record.',
    ],
  },
  duo: {
    name: 'Duo',
    poses: [
      'Back to back.',
      'Look only at each other.',
      'Forehead to forehead.',
      'One laughs, one stays serious.',
      'Half a heart each.',
      'A dramatic movie-poster stare.',
      'Swap expressions.',
      'Just be yourselves.',
    ],
  },
  solo: {
    name: 'Solo',
    poses: [
      'Chin up, eyes to the lens.',
      'Glance over your shoulder.',
      'A quiet half smile.',
      'Hands in your hair.',
      'Look up at the ceiling.',
      'Your most mysterious face.',
      'Laugh at your own joke.',
      'A little wave goodbye.',
    ],
  },
  family: {
    name: 'Family',
    poses: [
      'Everybody, say cheese.',
      'Tallest at the back.',
      'Bunny ears behind someone.',
      'Look at the youngest.',
      'Everyone point to the camera.',
      'Your best family portrait.',
      'All together: the silliest face.',
      'One more, nobody blink.',
    ],
  },
  random: { name: 'Random', poses: [] },
  none: { name: 'No instructions', poses: [] },
};

export const POSE_COLLECTION_IDS = Object.keys(POSE_COLLECTIONS);

/** Seeded shuffle so "Random" is stable for a session but different between sessions. */
export function buildPoseList(collectionId, seed = Date.now()) {
  if (collectionId === 'none') return Array(8).fill('');
  if (collectionId === 'random') {
    const pool = Object.entries(POSE_COLLECTIONS)
      .filter(([id]) => id !== 'random' && id !== 'none')
      .flatMap(([, c]) => c.poses);
    let s = seed >>> 0 || 1;
    const rand = () => {
      s ^= s << 13; s >>>= 0;
      s ^= s >> 17;
      s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
    const copy = [...new Set(pool)];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, 8);
  }
  const c = POSE_COLLECTIONS[collectionId] || POSE_COLLECTIONS.classic;
  return c.poses.slice(0, 8);
}
