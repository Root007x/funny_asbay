import type { NpcAppearance, NpcClip, NpcDefinition, NpcId, NpcMood } from './types';

const ALL_CLIPS: readonly NpcClip[] = ['idle', 'walk', 'run', 'panic', 'lookBack', 'reaction', 'hide'];

const look = (mood: NpcMood, hair: string, ...accessories: string[]): NpcAppearance => ({
  ...{ mood, hair, accessories },
  colors: {},
  proportions: { height: 1, width: 1, head: 1 },
});

/** Six made-up people. Nobody real is meant. The names of colours, hair and accessories are those in the files. */
export const NPC_DEFINITIONS: Readonly<Record<NpcId, NpcDefinition>> = {
  nervous: {
    ...{ id: 'nervous', model: 'models/npc/nervous.glb', displayName: 'ভীতু ভাই', personality: 'nervous' },
    ...{ scale: 1, height: 2.14, clips: ALL_CLIPS },
    hairstyles: ['sidePart', 'bowl'],
    accessories: ['glasses', 'sweat', 'bag'],
    colorVariations: {
      shirt: ['#8fc7ee', '#f3d98b', '#b9e0b0', '#e8b4c8'],
      trousers: ['#7d5a3c', '#4a5068', '#5d6b45'],
      hair: ['#1f1420', '#3a2118', '#55504f'],
      bag: ['#d8453a', '#2f7f8f', '#e0962a'],
    },
    proportionRange: { height: 0.05, width: 0.06, head: 0.05 },
    defaultAppearance: look('worried', 'sidePart', 'glasses', 'sweat', 'bag'),
  },
  overconfident: {
    ...{ id: 'overconfident', model: 'models/npc/overconfident.glb', displayName: 'হিরো ভাই' },
    ...{ personality: 'overconfident', scale: 1, height: 2.13, clips: ALL_CLIPS },
    hairstyles: ['pompadour', 'slick'],
    accessories: ['sunglasses', 'chain', 'moustache'],
    colorVariations: {
      jacket: ['#e0218a', '#1f8fd6', '#e2542a', '#2fa36b'],
      tee: ['#ffffff', '#ffe08a', '#22242e'],
      trousers: ['#262a45', '#efe6d2', '#5a2d3c'],
      hair: ['#17111c', '#4a2413', '#8a3b1c'],
    },
    proportionRange: { height: 0.05, width: 0.07, head: 0.05 },
    defaultAppearance: look('smug', 'pompadour', 'chain'),
  },
  lazy: {
    ...{ id: 'lazy', model: 'models/npc/lazy.glb', displayName: 'আলসে ভাই', personality: 'lazy' },
    ...{ scale: 1, height: 2, clips: ALL_CLIPS },
    hairstyles: ['bedhead', 'balding'],
    accessories: ['gamchha', 'eyeMask'],
    colorVariations: {
      vest: ['#fbf8ee', '#cfe0ea', '#e6d3b0'],
      lungi: ['#1f8a5b', '#2c5fa8', '#a8323c', '#7a4a9c'],
      gamchha: ['#e0332f', '#2f9e8f', '#e88a1f'],
      hair: ['#241a1d', '#6a6563', '#40261a'],
      mask: ['#6a4fb8', '#d85a8a', '#2f7f8f'],
    },
    proportionRange: { height: 0.05, width: 0.08, head: 0.05 },
    defaultAppearance: look('sleepy', 'bedhead', 'gamchha'),
  },
  dramatic: {
    ...{ id: 'dramatic', model: 'models/npc/dramatic.glb', displayName: 'নাটুকে ভাই', personality: 'dramatic' },
    ...{ scale: 1, height: 2.36, clips: ALL_CLIPS },
    hairstyles: ['waves', 'bun'],
    accessories: ['shawl', 'rose'],
    colorVariations: {
      panjabi: ['#6d2fa3', '#a32f4a', '#1f6f7a', '#2f3f8f'],
      shawl: ['#ffc21f', '#f2efe2', '#ff7a4a'],
      shoes: ['#e8a62c', '#8a4a2a'],
      hair: ['#2a1712', '#17111c', '#6b3a1e'],
      rose: ['#e8203f', '#ffb0c8', '#fff3d6'],
    },
    proportionRange: { height: 0.04, width: 0.06, head: 0.04 },
    defaultAppearance: look('theatrical', 'waves', 'shawl', 'rose'),
  },
  confused: {
    ...{ id: 'confused', model: 'models/npc/confused.glb', displayName: 'ভ্যাবলা ভাই', personality: 'confused' },
    ...{ scale: 1, height: 2.13, clips: ALL_CLIPS },
    hairstyles: ['question', 'curls', 'short'],
    accessories: ['cap', 'backpack'],
    colorVariations: {
      tee: ['#ff8a1f', '#35a7c9', '#7fb83a', '#e65a7a'],
      shorts: ['#4a6fb0', '#8a6a3f', '#4d5a4a'],
      shoes: ['#d8304a', '#2f6fd0', '#3a3a44'],
      hair: ['#3a2118', '#17111c', '#7a4320'],
      cap: ['#19a39a', '#d8453a', '#3f4fb0'],
      backpack: ['#7a48c0', '#2f8f5a', '#c8542a'],
    },
    proportionRange: { height: 0.06, width: 0.06, head: 0.05 },
    defaultAppearance: look('puzzled', 'question', 'backpack'),
  },
  runner: {
    ...{ id: 'runner', model: 'models/npc/runner.glb', displayName: 'দৌড় ভাই', personality: 'fastRunner' },
    ...{ scale: 1, height: 2.1, clips: ALL_CLIPS },
    hairstyles: ['swept', 'crop'],
    accessories: ['headband', 'medal'],
    colorVariations: {
      singlet: ['#0f8f4f', '#1f5fc8', '#f0b81f', '#d83a3a'],
      sash: ['#e2283c', '#ffffff', '#1b1f3a'],
      shorts: ['#1b1f3a', '#7a1f2c', '#e9e4d6'],
      shoes: ['#ff4b2b', '#28b8d8', '#b8e02a'],
      band: ['#ff4b2b', '#1f8fd6', '#ffd23c'],
      hair: ['#17111c', '#3a2118'],
    },
    proportionRange: { height: 0.05, width: 0.05, head: 0.04 },
    defaultAppearance: look('eager', 'swept', 'headband', 'medal'),
  },
};

export const NPC_IDS = Object.keys(NPC_DEFINITIONS) as readonly NpcId[];
