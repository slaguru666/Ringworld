// The companion imports pure rules data from the Foundry system source in ../src/module.
// Those files reference Foundry globals inside functions the companion never calls.
// These loose declarations let `tsc` check the companion without Foundry's type package.
declare const game: { items: { map<T>(fn: (item: any) => T): T[]; [key: string]: any }; [key: string]: any };
declare const CONFIG: any;
declare const foundry: any;
declare const ui: any;
declare const Hooks: any;
declare const ChatMessage: any;
declare const Dialog: any;
declare function getDocumentClass(name: string): any;
declare class Roll {
  constructor(formula: string, data?: any);
  total: number;
  evaluate(): Promise<Roll>;
}
declare const Folder: any;
declare const Item: any;
declare const Actor: any;
declare const JournalEntry: any;
