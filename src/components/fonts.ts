import { Heebo, Manrope } from "next/font/google";

const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"], adjustFontFallback: false });
const heebo = Heebo({ variable: "--font-heebo", subsets: ["hebrew"] });

export const FONT_VARIABLES = `${manrope.variable} ${heebo.variable}`;
