import React from "react";
import {CategoryGlyph, SubcategoryGlyph} from "./categoryIcons";
import type {LedgerCategory, LedgerEntry} from "./types";

export default function EntryGlyph({entry, catalog}: {entry: LedgerEntry; catalog: LedgerCategory[]}) {
  const category = catalog.find(c => c.id === entry.category);
  return <span className="hl-entry-glyph">{entry.subcategory && category
    ? <SubcategoryGlyph category={category} name={entry.subcategory}/>
    : <CategoryGlyph id={entry.category}/>}</span>;
}
