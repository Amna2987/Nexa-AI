
function chunkText(text, maxWords = 400, overlapWords = 60) {
  if (typeof text !== "string" || !text.trim()) {
    return [];
  }

  if (
    !Number.isInteger(maxWords) ||
    !Number.isInteger(overlapWords) ||
    maxWords < 1 ||
    overlapWords < 0 ||
    overlapWords >= maxWords
  ) {
    throw new Error("Invalid chunk size or overlap.");
  }

  const units = text
    .replace(/\r\n?/g, "\n")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((unit) => unit.trim())
    .filter(Boolean);

  const chunks = [];

  let currentWords = [];
  let currentStartWord = 0;
  let globalWordCursor = 0;

  function flushChunk() {
    if (!currentWords.length) return;

    const endWord = currentStartWord + currentWords.length;

    chunks.push({
      text: currentWords.join(" "),
      startWord: currentStartWord,
      endWord,
      wordCount: currentWords.length,
    });

    currentWords =
      overlapWords > 0
        ? currentWords.slice(-overlapWords)
        : [];

    currentStartWord = endWord - currentWords.length;
  }

  for (const unit of units) {
    const words = unit.split(/\s+/);
    let offset = 0;

    while (offset < words.length) {
      if (currentWords.length === maxWords) {
        flushChunk();
      }

      if (!currentWords.length) {
        currentStartWord = globalWordCursor;
      }

      const available = maxWords - currentWords.length;
      const part = words.slice(offset, offset + available);

      currentWords.push(...part);

      offset += part.length;
      globalWordCursor += part.length;
    }
  }

  if (currentWords.length) {
    const endWord = currentStartWord + currentWords.length;

    chunks.push({
      text: currentWords.join(" "),
      startWord: currentStartWord,
      endWord,
      wordCount: currentWords.length,
    });
  }

  return chunks;
}

module.exports = chunkText;
