// Utility functions to extract metrics from dream content

export const calculateWordCount = (text: string): number => {
  return text.trim().split(/\s+/).filter(word => word.length > 0).length;
};

export const estimateDreamDuration = (wordCount: number): number => {
  // Average dream is ~10 minutes, more content suggests longer dream
  // Rough estimate: 20 words = 1 minute of dream content
  return Math.max(1, Math.round(wordCount / 20));
};

export const extractCharactersCount = (text: string): number => {
  // Look for person-related words
  const personPatterns = /\b(person|people|man|woman|boy|girl|child|friend|mother|father|brother|sister|family|stranger|someone|anyone|everyone|they|them|he|she|guy|lady|kid)\b/gi;
  const matches = text.match(personPatterns) || [];
  // Deduplicate and estimate unique characters
  const unique = new Set(matches.map(m => m.toLowerCase()));
  return unique.size;
};

export const extractLocationsCount = (text: string): number => {
  // Look for location-related words
  const locationPatterns = /\b(house|home|room|building|school|office|street|road|city|town|forest|beach|ocean|mountain|car|plane|train|hospital|store|restaurant|park|garden|hotel|airport|station|bridge|castle|tower|cave|island|lake|river)\b/gi;
  const matches = text.match(locationPatterns) || [];
  const unique = new Set(matches.map(m => m.toLowerCase()));
  return unique.size;
};

export const extractObjectsCount = (text: string): number => {
  // Look for common dream objects
  const objectPatterns = /\b(door|window|mirror|phone|car|book|key|water|fire|light|dark|clock|money|food|animal|dog|cat|bird|snake|spider|knife|gun|sword|clothes|shoes|bag|box|letter|picture|computer|phone|tree|flower)\b/gi;
  const matches = text.match(objectPatterns) || [];
  const unique = new Set(matches.map(m => m.toLowerCase()));
  return unique.size;
};

export const detectDreamTypes = (text: string, tags: string[]): string[] => {
  const types: string[] = [];
  const lowerText = text.toLowerCase();
  const lowerTags = tags.map(t => t.toLowerCase());

  // Lucid dream indicators
  if (lowerText.includes('realized i was dreaming') || 
      lowerText.includes('knew it was a dream') ||
      lowerText.includes('became lucid') ||
      lowerTags.includes('lucid')) {
    types.push('lucid');
  }

  // Nightmare indicators
  if (lowerText.includes('scared') || 
      lowerText.includes('terrified') ||
      lowerText.includes('nightmare') ||
      lowerText.includes('chased') ||
      lowerText.includes('attacked') ||
      lowerTags.includes('nightmare')) {
    types.push('nightmare');
  }

  // Flying dream
  if (lowerText.includes('flying') || 
      lowerText.includes('floated') ||
      lowerText.includes('soaring') ||
      lowerTags.includes('flying')) {
    types.push('flying');
  }

  // Falling dream
  if (lowerText.includes('falling') || 
      lowerText.includes('dropped') ||
      lowerTags.includes('falling')) {
    types.push('falling');
  }

  // Chase dream
  if (lowerText.includes('chased') || 
      lowerText.includes('running from') ||
      lowerText.includes('being followed')) {
    types.push('chase');
  }

  // Death/dying dream
  if (lowerText.includes('died') || 
      lowerText.includes('dying') ||
      lowerText.includes('death') ||
      lowerText.includes('killed')) {
    types.push('death');
  }

  // Prophetic/premonition
  if (lowerText.includes('future') || 
      lowerText.includes('prediction') ||
      lowerText.includes('premonition') ||
      lowerTags.includes('prophetic')) {
    types.push('prophetic');
  }

  // Recurring indicator
  if (lowerText.includes('again') || 
      lowerText.includes('same dream') ||
      lowerText.includes('recurring') ||
      lowerTags.includes('recurring')) {
    types.push('recurring');
  }

  return types;
};

export const calculateSentimentScore = (mood: string, emotion: string): number => {
  const positiveIndicators = ['happy', 'joy', 'peaceful', 'calm', 'excited', 'love', 'hopeful', 'content'];
  const negativeIndicators = ['sad', 'angry', 'scared', 'anxious', 'fear', 'confused', 'stressed', 'nightmare'];
  
  const lowerMood = mood?.toLowerCase() || '';
  const lowerEmotion = emotion?.toLowerCase() || '';
  
  let score = 0;
  
  positiveIndicators.forEach(indicator => {
    if (lowerMood.includes(indicator) || lowerEmotion.includes(indicator)) {
      score += 0.25;
    }
  });
  
  negativeIndicators.forEach(indicator => {
    if (lowerMood.includes(indicator) || lowerEmotion.includes(indicator)) {
      score -= 0.25;
    }
  });
  
  // Clamp between -1 and 1
  return Math.max(-1, Math.min(1, score));
};

export const getCurrentLogTime = (): string => {
  const now = new Date();
  return now.toTimeString().split(' ')[0]; // Returns "HH:MM:SS"
};
