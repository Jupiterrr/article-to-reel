/** What the editor can do about a PDF that cannot be imported: save it again or take another one. */
export const pdfProblems = {
  unreadable: {
    title: 'This PDF can’t be imported',
    text: 'Please save the article again with Google Chrome:',
    steps: [
      'Open the article on thepioneer.de and sign in.',
      'Scroll to the end so all pictures load.',
      'Choose Print, then “Save as PDF”.',
    ],
  },
  'no-article': {
    title: 'No Pioneer article found',
    text: 'Please choose a PDF of a single article or briefing from thepioneer.de.',
    steps: [],
  },
}

export type PdfProblem = keyof typeof pdfProblems

/** An import problem the editor can solve. */
export class ImportError extends Error {
  readonly problem: PdfProblem

  /** The reason is for the console. The editor sees the text of the problem. */
  constructor(problem: PdfProblem, reason: string, options?: ErrorOptions) {
    super(reason, options)
    this.problem = problem
  }
}
