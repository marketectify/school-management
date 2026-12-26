import { createContext, useContext } from 'react';

// The words of the chosen language. A word without a translation stays in English.
export const Words = createContext({});
export const useWords = () => { const words = useContext(Words); const t = text => Array.isArray(text) ? text.map(t) : typeof text === 'string' ? (Object.hasOwn(words, text.trim()) && words[text.trim()] ? text.replace(text.trim(), () => words[text.trim()]) : text) : text; return t; };
// One word inside a page: <T>Save</T>
export const T = ({ children }) => useWords()(children);
