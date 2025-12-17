export interface WordChallenge {
  word: string; // The full word, e.g., "ELEFANTE"
  syllables: string[]; // ["E", "LE", "FAN", "TE"] - logical grouping if needed, but we do letters
  definition: string; // "Un grande animale con la proboscide"
  description: string; // New: "È un animale grigio enorme che usa la proboscide per bere."
  scrambled: string[]; // Letters mixed up
  imageUrl?: string; // Generated image
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export enum AppTab {
  GAME = 'GAME',
  CHAT = 'CHAT',
  PHOTO_HUNT = 'PHOTO_HUNT',
  REWARDS = 'REWARDS'
}

export interface GeneratedVideo {
  uri: string;
}