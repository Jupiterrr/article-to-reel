# To-do

- [x] **Move the Reel generation sequence to the server**
  - **Why:** `src/stores/GenerationStore.ts` runs the steps in the browser and keeps the progress in memory. Reloading or closing the tab loses the progress of unfinished Reels.
  - **What:** Run plan, write, check, fix, design and voice as a background job on the server. Store the progress after each step. The browser only starts the job, shows its progress and offers "Try again".
  - **Watch out:** The browser also shrinks the article's pictures for the design step (`src/article/smallPictures.ts`). That has to move too, or happen at import.
  - **Done when:** Reels are finished even if the tab is reloaded or closed, the page shows the current progress when it is opened again, and "Try again" still goes on from the failed step.
