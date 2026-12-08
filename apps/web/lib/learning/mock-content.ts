import type { ExercisePresentation, ExerciseSolution } from "./types";

/** Mock presentation data keyed by `Exercise.id`. Expected answers are intentionally not part of it. */
export const mockExercisePresentations: ExercisePresentation[] = [
  {
    exerciseId: "animal-names-recognition",
    instruction: "Look at the picture, then choose the word that names the animal.",
    options: [
      { id: "cat", label: "Cat" },
      { id: "dog", label: "Dog" },
      { id: "bird", label: "Bird" },
      { id: "fish", label: "Fish" },
    ],
    type: "recognition",
    visual: { label: "A small furry pet with pointed ears, long whiskers and a long tail.", symbol: "🐱" },
  },
  {
    exerciseId: "animal-names-spelling",
    instruction: "Look at the picture, then type the name of the animal.",
    prompt: "What is this animal called?",
    type: "spelling",
    visual: { label: "A friendly furry pet with floppy ears that wags its tail and barks.", symbol: "🐶" },
  },
  {
    exerciseId: "animal-sounds-choice",
    instruction: "Choose the animal that makes this sound.",
    options: [
      { id: "cat", label: "Cat" },
      { id: "cow", label: "Cow" },
      { id: "duck", label: "Duck" },
      { id: "sheep", label: "Sheep" },
    ],
    prompt: "Which animal says “moo”?",
    type: "multiple_choice",
  },
  {
    exerciseId: "describing-animals-manipulation",
    instruction: "Select the words in the right order to build a sentence.",
    prompt: "Describe a big elephant.",
    tiles: [
      { id: "is", label: "is" },
      { id: "big", label: "big" },
      { id: "the", label: "The" },
      { id: "elephant", label: "elephant" },
    ],
    type: "direct_manipulation",
  },
  {
    exerciseId: "wild-animals-recognition",
    instruction: "Look at the picture, then choose the word that names the wild animal.",
    options: [
      { id: "tiger", label: "Tiger" },
      { id: "lion", label: "Lion" },
      { id: "bear", label: "Bear" },
      { id: "wolf", label: "Wolf" },
    ],
    type: "recognition",
    visual: { label: "A large wild animal with golden fur and a thick mane around its head.", symbol: "🦁" },
  },
  {
    exerciseId: "food-basics-recognition",
    instruction: "Look at the picture, then choose the word that names the food.",
    options: [
      { id: "cheese", label: "Cheese" },
      { id: "rice", label: "Rice" },
      { id: "bread", label: "Bread" },
      { id: "apple", label: "Apple" },
    ],
    type: "recognition",
    visual: { label: "A baked loaf with a golden brown crust, often sliced for sandwiches.", symbol: "🍞" },
  },
  {
    exerciseId: "drinks-choice",
    instruction: "Choose the best answer.",
    options: [
      { id: "lemonade", label: "Lemonade" },
      { id: "tea", label: "Tea" },
      { id: "milkshake", label: "Milkshake" },
      { id: "cold-water", label: "Cold water" },
    ],
    prompt: "Which of these drinks is usually served hot?",
    type: "multiple_choice",
  },
  {
    exerciseId: "daily-activities-choice",
    instruction: "Choose the word that completes the sentence.",
    options: [
      { id: "brush", label: "brush" },
      { id: "brushes", label: "brushes" },
      { id: "brushing", label: "brushing" },
      { id: "brushed", label: "brushed" },
    ],
    prompt: "Every morning, I ___ my teeth.",
    type: "multiple_choice",
  },
  {
    exerciseId: "talking-about-routines-spelling",
    instruction: "Type the missing word to complete the phrase.",
    prompt: "I wake ___ at seven o’clock.",
    type: "spelling",
  },
  {
    exerciseId: "ordering-food-manipulation",
    instruction: "Select the words in the right order to build a polite order.",
    prompt: "Politely ask for a coffee.",
    tiles: [
      { id: "coffee", label: "coffee" },
      { id: "would", label: "would" },
      { id: "please", label: "please" },
      { id: "i", label: "I" },
      { id: "a", label: "a" },
      { id: "like", label: "like" },
    ],
    type: "direct_manipulation",
  },
  {
    exerciseId: "meeting-people-choice",
    instruction: "Choose the best reply.",
    options: [
      { id: "yesterday", label: "See you yesterday." },
      { id: "nice-too", label: "Nice to meet you too." },
      { id: "apples", label: "I am twelve apples." },
      { id: "sit", label: "Please sit down." },
    ],
    prompt: "Someone you have just met says, “Nice to meet you!”",
    type: "multiple_choice",
  },
];

/** Mock expected answers keyed by `Exercise.id`. Server-side only: never import this from a client component. */
export const mockExerciseSolutions: ExerciseSolution[] = [
  {
    exerciseId: "animal-names-recognition",
    explanation: "The picture shows a cat.",
    optionId: "cat",
    type: "recognition",
  },
  {
    accepted: ["dog"],
    exerciseId: "animal-names-spelling",
    explanation: "The picture shows a dog.",
    type: "spelling",
  },
  {
    exerciseId: "animal-sounds-choice",
    explanation: "A cow says “moo”.",
    optionId: "cow",
    type: "multiple_choice",
  },
  {
    exerciseId: "describing-animals-manipulation",
    explanation: "The subject comes first, then the verb, then the describing word.",
    tileIds: ["the", "elephant", "is", "big"],
    type: "direct_manipulation",
  },
  {
    exerciseId: "wild-animals-recognition",
    explanation: "The picture shows a lion.",
    optionId: "lion",
    type: "recognition",
  },
  {
    exerciseId: "food-basics-recognition",
    explanation: "The picture shows bread.",
    optionId: "bread",
    type: "recognition",
  },
  {
    exerciseId: "drinks-choice",
    explanation: "Tea is usually served hot.",
    optionId: "tea",
    type: "multiple_choice",
  },
  {
    exerciseId: "daily-activities-choice",
    explanation: "For a regular habit with “I”, use the base form of the verb.",
    optionId: "brush",
    type: "multiple_choice",
  },
  {
    accepted: ["up"],
    exerciseId: "talking-about-routines-spelling",
    explanation: "“Wake up” means to stop sleeping.",
    type: "spelling",
  },
  {
    exerciseId: "ordering-food-manipulation",
    explanation: "A polite order starts with “I would like” and ends with “please”.",
    tileIds: ["i", "would", "like", "a", "coffee", "please"],
    type: "direct_manipulation",
  },
  {
    exerciseId: "meeting-people-choice",
    explanation: "“Nice to meet you too.” is the natural reply.",
    optionId: "nice-too",
    type: "multiple_choice",
  },
];
