// Single source for tools built on the src/tools/<slug>/ pattern.
// Configs are plain data, so Node scripts (sitemap, QA) can import this file;
// Tool.tsx modules are only referenced through lazy loaders.
import type { ComponentType } from "react";
import type { ToolConfig } from "./types";
import mergePdf from "./merge-pdf/tool.config";
import rotatePdf from "./rotate-pdf/tool.config";
import splitPdf from "./split-pdf/tool.config";
import removePages from "./remove-pages/tool.config";
import extractPages from "./extract-pages/tool.config";
import organizePages from "./organize-pages/tool.config";
import addPageNumbers from "./add-page-numbers/tool.config";
import addWatermark from "./add-watermark/tool.config";
import flattenPdf from "./flatten-pdf/tool.config";
import protectPdf from "./protect-pdf/tool.config";
import unlockPdf from "./unlock-pdf/tool.config";
import pdfMetadataEditor from "./pdf-metadata-editor/tool.config";
import addPdfPermissions from "./add-pdf-permissions/tool.config";
import removePdfRestrictions from "./remove-pdf-restrictions/tool.config";
import duplicatePdfPages from "./duplicate-pdf-pages/tool.config";
import insertPagePdf from "./insert-page-pdf/tool.config";
import replacePdfPage from "./replace-pdf-page/tool.config";
import cropPdf from "./crop-pdf/tool.config";
import pdfPageSizeChanger from "./pdf-page-size-changer/tool.config";
import addHeaderFooter from "./add-header-footer/tool.config";
import jpgToPdf from "./jpg-to-pdf/tool.config";
import repairPdf from "./repair-pdf/tool.config";
import pdfBookmarkEditor from "./pdf-bookmark-editor/tool.config";
import pngToPdf from "./png-to-pdf/tool.config";
import pdfPageShuffle from "./pdf-page-shuffle/tool.config";
import pdfBookletCreator from "./pdf-booklet-creator/tool.config";
import addBackgroundPdf from "./add-background-pdf/tool.config";
import splitPdfBySize from "./split-pdf-by-size/tool.config";
import cleanPdf from "./clean-pdf/tool.config";
import removeHiddenData from "./remove-hidden-data/tool.config";
import removeUnusedObjects from "./remove-unused-objects/tool.config";
import pdfLinkExtractor from "./pdf-link-extractor/tool.config";
import pdfBookmarkExtractor from "./pdf-bookmark-extractor/tool.config";
import extractPdfFormData from "./extract-pdf-form-data/tool.config";
import pdfPageSizeChecker from "./pdf-page-size-checker/tool.config";
import pdfPageCounter from "./pdf-page-counter/tool.config";
import pdfFileSizeChecker from "./pdf-file-size-checker/tool.config";
import pdfFontExtractor from "./pdf-font-extractor/tool.config";
import pdfWordCounter from "./pdf-word-counter/tool.config";
import pdfStructureViewer from "./pdf-structure-viewer/tool.config";
import pdfAccessibilityChecker from "./pdf-accessibility-checker/tool.config";
import pdfBlankPageRemover from "./pdf-blank-page-remover/tool.config";
import batchPdfRenamer from "./batch-pdf-renamer/tool.config";
import addImageToPdf from "./add-image-to-pdf/tool.config";
import securePdfSharing from "./secure-pdf-sharing/tool.config";
import optimizePdfPrinting from "./optimize-pdf-printing/tool.config";
import addShapesPdf from "./add-shapes-pdf/tool.config";
import addArrowsPdf from "./add-arrows-pdf/tool.config";
import highlightPdf from "./highlight-pdf/tool.config";
import underlinePdfText from "./underline-pdf-text/tool.config";
import strikethroughPdfText from "./strikethrough-pdf-text/tool.config";
import extractImagesPdf from "./extract-images-pdf/tool.config";
import comparePdf from "./compare-pdf/tool.config";
import pdfToJpg from "./pdf-to-jpg/tool.config";
import pdfToPng from "./pdf-to-png/tool.config";
import pdfThumbnailGenerator from "./pdf-thumbnail-generator/tool.config";
import redactPdf from "./redact-pdf/tool.config";
import digitalSignatureValidator from "./digital-signature-validator/tool.config";
import signPdf from "./sign-pdf/tool.config";
import pdfToPdfa from "./pdf-to-pdfa/tool.config";
import editPdf from "./edit-pdf/tool.config";
import removeWatermarkPdf from "./remove-watermark-pdf/tool.config";
import removeBackgroundPdf from "./remove-background-pdf/tool.config";
import replaceTextPdf from "./replace-text-pdf/tool.config";
import compressPdf from "./compress-pdf/tool.config";
import optimizePdf from "./optimize-pdf/tool.config";
import compressImagesPdf from "./compress-images-pdf/tool.config";
import reducePdfResolution from "./reduce-pdf-resolution/tool.config";
import ocrPdf from "./ocr-pdf/tool.config";
import scanToPdf from "./scan-to-pdf/tool.config";
import sha256Generator from "./sha256-generator/tool.config";
import sha1Generator from "./sha1-generator/tool.config";
import sha512Generator from "./sha512-generator/tool.config";
import md5Generator from "./md5-generator/tool.config";
import passwordGenerator from "./password-generator/tool.config";
import jsonValidator from "./json-validator/tool.config";
import jsonMinifier from "./json-minifier/tool.config";
import jsonToCsv from "./json-to-csv/tool.config";
import jsonToXml from "./json-to-xml/tool.config";
import jsonToYaml from "./json-to-yaml/tool.config";
import jsonToBase64 from "./json-to-base64/tool.config";
import urlEncoder from "./url-encoder/tool.config";
import urlDecoder from "./url-decoder/tool.config";
import base64Encoder from "./base64-encoder/tool.config";
import base64Decoder from "./base64-decoder/tool.config";
import htmlEncoder from "./html-encoder/tool.config";
import htmlDecoder from "./html-decoder/tool.config";
import stringEscape from "./string-escape/tool.config";
import stringUnescape from "./string-unescape/tool.config";
import unicodeEscape from "./unicode-escape/tool.config";
import unicodeUnescape from "./unicode-unescape/tool.config";
import slugifyText from "./slugify-text/tool.config";
import textReverser from "./text-reverser/tool.config";
import lineSorter from "./line-sorter/tool.config";
import wordCounter from "./word-counter/tool.config";
import caseConverter from "./case-converter/tool.config";
import removeDuplicateLines from "./remove-duplicate-lines/tool.config";
import sentenceCounter from "./sentence-counter/tool.config";
import textSorter from "./text-sorter/tool.config";
import removeExtraSpaces from "./remove-extra-spaces/tool.config";
import removeDuplicateWords from "./remove-duplicate-words/tool.config";
import textRepeater from "./text-repeater/tool.config";
import textToList from "./text-to-list/tool.config";
import listToText from "./list-to-text/tool.config";
import characterCounter from "./character-counter/tool.config";
import jwtDecoder from "./jwt-decoder/tool.config";
import queryStringParser from "./query-string-parser/tool.config";
import queryStringBuilder from "./query-string-builder/tool.config";
import uuidGenerator from "./uuid-generator/tool.config";
import percentageCalculator from "./percentage-calculator/tool.config";
import bmiCalculator from "./bmi-calculator/tool.config";
import averageCalculator from "./average-calculator/tool.config";
import discountCalculator from "./discount-calculator/tool.config";
import tipCalculator from "./tip-calculator/tool.config";
import loanCalculator from "./loan-calculator/tool.config";
import ageCalculator from "./age-calculator/tool.config";
import dateDifferenceCalculator from "./date-difference-calculator/tool.config";
import timeDurationCalculator from "./time-duration-calculator/tool.config";
import emiCalculator from "./emi-calculator/tool.config";
import mortgageCalculator from "./mortgage-calculator/tool.config";
import roiCalculator from "./roi-calculator/tool.config";
import breakEvenCalculator from "./break-even-calculator/tool.config";
import salesTaxCalculator from "./sales-tax-calculator/tool.config";
import fuelCostCalculator from "./fuel-cost-calculator/tool.config";
import compoundInterestCalculator from "./compound-interest-calculator/tool.config";
import profitMarginCalculator from "./profit-margin-calculator/tool.config";
import jsonFlatten from "./json-flatten/tool.config";
import jsonKeyExtractor from "./json-key-extractor/tool.config";
import jsonToQueryString from "./json-to-query-string/tool.config";
import yamlToJson from "./yaml-to-json/tool.config";
import yamlValidator from "./yaml-validator/tool.config";
import xmlMinifier from "./xml-minifier/tool.config";
import csvToXml from "./csv-to-xml/tool.config";
import csvFormatter from "./csv-formatter/tool.config";
import tsvConverter from "./tsv-converter/tool.config";
import csvColumnFilter from "./csv-column-filter/tool.config";
import csvColumnSorter from "./csv-column-sorter/tool.config";
import csvDuplicateRemover from "./csv-duplicate-remover/tool.config";
import csvRowCounter from "./csv-row-counter/tool.config";
import xmlFormatter from "./xml-formatter/tool.config";
import xmlToJson from "./xml-to-json/tool.config";
import envToJson from "./env-to-json/tool.config";
import cssMinifier from "./css-minifier/tool.config";
import sqlMinifier from "./sql-minifier/tool.config";
import cssBeautifier from "./css-beautifier/tool.config";
import htmlMinifier from "./html-minifier/tool.config";
import htmlBeautifier from "./html-beautifier/tool.config";
import jsMinifier from "./js-minifier/tool.config";
import jsBeautifier from "./js-beautifier/tool.config";
import jsObfuscator from "./js-obfuscator/tool.config";
import jsDeobfuscator from "./js-deobfuscator/tool.config";
import sqlFormatter from "./sql-formatter/tool.config";
import graphqlFormatter from "./graphql-formatter/tool.config";
import envFileFormatter from "./env-file-formatter/tool.config";
import curlToFetch from "./curl-to-fetch/tool.config";
import base58Encoder from "./base58-encoder/tool.config";
import base58Decoder from "./base58-decoder/tool.config";
import hexTextConverter from "./hex-text-converter/tool.config";
import binaryTextConverter from "./binary-text-converter/tool.config";
import textToMorse from "./text-to-morse/tool.config";
import morseToText from "./morse-to-text/tool.config";
import caesarCipher from "./caesar-cipher/tool.config";
import reverseWords from "./reverse-words/tool.config";
import xorEncrypt from "./xor-encrypt/tool.config";
import hmacGenerator from "./hmac-generator/tool.config";
import jwtExpiryChecker from "./jwt-expiry-checker/tool.config";
import checksumValidator from "./checksum-validator/tool.config";
import randomStringGenerator from "./random-string-generator/tool.config";
import randomNumberGenerator from "./random-number-generator/tool.config";
import saltGenerator from "./salt-generator/tool.config";
import secureTokenGenerator from "./secure-token-generator/tool.config";
import passwordStrengthAnalyzer from "./password-strength-analyzer/tool.config";
import uuidValidator from "./uuid-validator/tool.config";
import randomPasswordList from "./random-password-list/tool.config";
import palindromeChecker from "./palindrome-checker/tool.config";
import removePunctuation from "./remove-punctuation/tool.config";
import textPrefixSuffix from "./text-prefix-suffix/tool.config";
import textWrap from "./text-wrap/tool.config";
import textToSlug from "./text-to-slug/tool.config";
import textColumnFormatter from "./text-column-formatter/tool.config";
import titleCaseConverter from "./title-case-converter/tool.config";
import textStatistics from "./text-statistics/tool.config";
import wordFrequencyAnalyzer from "./word-frequency-analyzer/tool.config";
import keywordExtractor from "./keyword-extractor/tool.config";
import readingTimeCalculator from "./reading-time-calculator/tool.config";
import syllableCounter from "./syllable-counter/tool.config";
import sentenceComplexity from "./sentence-complexity/tool.config";
import keywordDensityAnalyzer from "./keyword-density-analyzer/tool.config";
import textSimilarityChecker from "./text-similarity-checker/tool.config";
import textEncodingDetector from "./text-encoding-detector/tool.config";
import unicodeInspector from "./unicode-inspector/tool.config";
import urlParser from "./url-parser/tool.config";
import httpHeaderParser from "./http-header-parser/tool.config";
import metaTagAnalyzer from "./meta-tag-analyzer/tool.config";
import serpPreview from "./serp-preview/tool.config";
import robotsTxtTester from "./robots-txt-tester/tool.config";
import htmlSitemapGenerator from "./html-sitemap-generator/tool.config";
import cssAnalyzer from "./css-analyzer/tool.config";
import jsDependencyAnalyzer from "./js-dependency-analyzer/tool.config";
import xmlToCsv from "./xml-to-csv/tool.config";
import jsonToTable from "./json-to-table/tool.config";
import loremIpsumGenerator from "./lorem-ipsum-generator/tool.config";
import logFileFormatter from "./log-file-formatter/tool.config";
import cronExpressionParser from "./cron-expression-parser/tool.config";
import cssUnitConverter from "./css-unit-converter/tool.config";
import timestampConverter from "./timestamp-converter/tool.config";
import currencyConverter from "./currency-converter/tool.config";
import timeZoneConverter from "./time-zone-converter/tool.config";
import pageSpeedEstimator from "./page-speed-estimator/tool.config";
import unitConverter from "./unit-converter/tool.config";
import lengthConverter from "./length-converter/tool.config";
import weightConverter from "./weight-converter/tool.config";
import temperatureConverter from "./temperature-converter/tool.config";
import areaConverter from "./area-converter/tool.config";
import speedConverter from "./speed-converter/tool.config";
import timeConverter from "./time-converter/tool.config";
import dataStorageConverter from "./data-storage-converter/tool.config";
import httpStatusLookup from "./http-status-lookup/tool.config";
import mimeTypeFinder from "./mime-type-finder/tool.config";
import userAgentParser from "./user-agent-parser/tool.config";
import ipAddressInspector from "./ip-address-inspector/tool.config";
import colorCodeConverter from "./color-code-converter/tool.config";
import wcagColorPair from "./wcag-color-pair/tool.config";
import colorAccessibilityChecker from "./color-accessibility-checker/tool.config";
import tintShadeGenerator from "./tint-shade-generator/tool.config";
import colorHarmonyGenerator from "./color-harmony-generator/tool.config";
import randomColorGenerator from "./random-color-generator/tool.config";
import cssButtonGenerator from "./css-button-generator/tool.config";
import cssLoaderGenerator from "./css-loader-generator/tool.config";
import shadowLayerGenerator from "./shadow-layer-generator/tool.config";
import svgBlobGenerator from "./svg-blob-generator/tool.config";
import imageColorInverter from "./image-color-inverter/tool.config";
import imageEdgeDetector from "./image-edge-detector/tool.config";
import imageHistogram from "./image-histogram/tool.config";
import imageChannelSplitter from "./image-channel-splitter/tool.config";
import imageGamma from "./image-gamma/tool.config";
import imageThreshold from "./image-threshold/tool.config";
import imagePosterize from "./image-posterize/tool.config";
import imageColorQuantizer from "./image-color-quantizer/tool.config";
import imageOrientationFixer from "./image-orientation-fixer/tool.config";
import adjustBrightness from "./adjust-brightness/tool.config";
import adjustContrast from "./adjust-contrast/tool.config";
import imageSaturation from "./image-saturation/tool.config";
import blurImage from "./blur-image/tool.config";
import sharpenImage from "./sharpen-image/tool.config";
import imagePixelate from "./image-pixelate/tool.config";
import imageBackgroundBlur from "./image-background-blur/tool.config";
import imageFilters from "./image-filters/tool.config";
import svgPatternGenerator from "./svg-pattern-generator/tool.config";
import colorPaletteGenerator from "./color-palette-generator/tool.config";
import pngToJpg from "./png-to-jpg/tool.config";
import jpgToPng from "./jpg-to-png/tool.config";
import webpToJpg from "./webp-to-jpg/tool.config";
import webpToPng from "./webp-to-png/tool.config";
import jpgToWebp from "./jpg-to-webp/tool.config";
import pngToWebp from "./png-to-webp/tool.config";
import gifToJpg from "./gif-to-jpg/tool.config";
import bmpToPng from "./bmp-to-png/tool.config";
import imageRotator from "./image-rotator/tool.config";
import imageFlipper from "./image-flipper/tool.config";
import imageBorder from "./image-border/tool.config";
import imageTransparencyChecker from "./image-transparency-checker/tool.config";
import imageFormatDetector from "./image-format-detector/tool.config";
import imageDpiChecker from "./image-dpi-checker/tool.config";
import excelToCsv from "./excel-to-csv/tool.config";
import excelToJson from "./excel-to-json/tool.config";
import excelSheetSplitter from "./excel-sheet-splitter/tool.config";
import excelSheetMerger from "./excel-sheet-merger/tool.config";
import excelFormulaExtractor from "./excel-formula-extractor/tool.config";
import csvToExcel from "./csv-to-excel/tool.config";
import imageCompressor from "./image-compressor/tool.config";
import jpgCompressor from "./jpg-compressor/tool.config";
import pngCompressor from "./png-compressor/tool.config";
import webpCompressor from "./webp-compressor/tool.config";
import imageMetadataViewer from "./image-metadata-viewer/tool.config";
import removeImageMetadata from "./remove-image-metadata/tool.config";
import imageColorPalette from "./image-color-palette/tool.config";
import wordCompressor from "./word-compressor/tool.config";
import wordToHtml from "./word-to-html/tool.config";
import imageConverter from "./image-converter/tool.config";
import heicToJpg from "./heic-to-jpg/tool.config";
import heicToPng from "./heic-to-png/tool.config";
import imageResizer from "./image-resizer/tool.config";
import imageUpscaler from "./image-upscaler/tool.config";
import imageCropper from "./image-cropper/tool.config";
import removeBackground from "./remove-background/tool.config";
import addTextToPhoto from "./add-text-to-photo/tool.config";
import photoCollage from "./photo-collage/tool.config";
import instagramStoryMaker from "./instagram-story-maker/tool.config";
import textToSpeech from "./text-to-speech/tool.config";
import speechToText from "./speech-to-text/tool.config";
import annotatePdf from "./annotate-pdf/tool.config";
import pdfMarkupTool from "./pdf-markup-tool/tool.config";
import fillPdfForms from "./fill-pdf-forms/tool.config";
import createFillablePdf from "./create-fillable-pdf/tool.config";
import pdfToWord from "./pdf-to-word/tool.config";
import pdfToExcel from "./pdf-to-excel/tool.config";
import pdfToPpt from "./pdf-to-ppt/tool.config";
import htmlToPdf from "./html-to-pdf/tool.config";
import wordToPdf from "./word-to-pdf/tool.config";
import pptToPdf from "./ppt-to-pdf/tool.config";
import drawOnPdf from "./draw-on-pdf/tool.config";
import batchPdfConverter from "./batch-pdf-converter/tool.config";
import excelToPdf from "./excel-to-pdf/tool.config";
import emailToPdf from "./email-to-pdf/tool.config";
import wordToTxt from "./word-to-txt/tool.config";
import wordToJpg from "./word-to-jpg/tool.config";
import wordToPng from "./word-to-png/tool.config";
import wordSplitter from "./word-splitter/tool.config";
import wordPageExtractor from "./word-page-extractor/tool.config";
import pptSplitter from "./ppt-splitter/tool.config";
import pptToImages from "./ppt-to-images/tool.config";
import pptCompressor from "./ppt-compressor/tool.config";
import bulkPdfCompression from "./bulk-pdf-compression/tool.config";
import markdownToHtml from "./markdown-to-html/tool.config";
import htmlToMarkdown from "./html-to-markdown/tool.config";
import markdownPreview from "./markdown-preview/tool.config";
import markdownTableGenerator from "./markdown-table-generator/tool.config";
import textDiffChecker from "./text-diff-checker/tool.config";
import unixTimeConverter from "./unix-time-converter/tool.config";
import httpRequestBuilder from "./http-request-builder/tool.config";
import fileIntegrityChecker from "./file-integrity-checker/tool.config";
import scientificCalculator from "./scientific-calculator/tool.config";
import qrCodeGenerator from "./qr-code-generator/tool.config";
import barcodeGenerator from "./barcode-generator/tool.config";
import borderRadiusGenerator from "./border-radius-generator/tool.config";
import gradientGenerator from "./gradient-generator/tool.config";
import cssShadowGenerator from "./css-shadow-generator/tool.config";
import emojiPicker from "./emoji-picker/tool.config";
import flexboxPlayground from "./flexbox-playground/tool.config";
import cssGridGenerator from "./css-grid-generator/tool.config";
import bezierEasingVisualizer from "./bezier-easing-visualizer/tool.config";
import cssFilterGenerator from "./css-filter-generator/tool.config";
import glassmorphismGenerator from "./glassmorphism-generator/tool.config";
import neumorphismGenerator from "./neumorphism-generator/tool.config";
import cssScrollbarStyler from "./css-scrollbar-styler/tool.config";
import cssClipPathGenerator from "./css-clip-path-generator/tool.config";
import cssResetGenerator from "./css-reset-generator/tool.config";
import nthChildVisualizer from "./nth-child-visualizer/tool.config";
import cssAnimationGenerator from "./css-animation-generator/tool.config";
import cssKeyframeTimeline from "./css-keyframe-timeline/tool.config";
import cssGradientAnimator from "./css-gradient-animator/tool.config";
import cssCardGenerator from "./css-card-generator/tool.config";
import jsonFormatter from "./json-formatter/tool.config";
import regexTester from "./regex-tester/tool.config";
import findAndReplace from "./find-and-replace/tool.config";
import svgPathEditor from "./svg-path-editor/tool.config";
import svgPolygonGenerator from "./svg-polygon-generator/tool.config";
import fontPairingVisualizer from "./font-pairing-visualizer/tool.config";
import jsonToExcel from "./json-to-excel/tool.config";
import colorBlindnessSimulator from "./color-blindness-simulator/tool.config";
import imageWatermarkPreviewer from "./image-watermark-previewer/tool.config";
import faviconPreview from "./favicon-preview/tool.config";
import svgToPng from "./svg-to-png/tool.config";
import svgToJpg from "./svg-to-jpg/tool.config";

type Loader = () => Promise<{ default: ComponentType }>;

interface RegisteredTool { config: ToolConfig; load: Loader }

export const TOOL_REGISTRY: RegisteredTool[] = [
  { config: md5Generator, load: () => import("./md5-generator/Tool") },
  { config: passwordGenerator, load: () => import("./password-generator/Tool") },
  { config: sha1Generator, load: () => import("./sha1-generator/Tool") },
  { config: sha256Generator, load: () => import("./sha256-generator/Tool") },
  { config: sha512Generator, load: () => import("./sha512-generator/Tool") },
  { config: jsonValidator, load: () => import("./json-validator/Tool") },
  { config: jsonMinifier, load: () => import("./json-minifier/Tool") },
  { config: jsonToCsv, load: () => import("./json-to-csv/Tool") },
  { config: jsonToXml, load: () => import("./json-to-xml/Tool") },
  { config: jsonToYaml, load: () => import("./json-to-yaml/Tool") },
  { config: jsonToBase64, load: () => import("./json-to-base64/Tool") },
  { config: urlEncoder, load: () => import("./url-encoder/Tool") },
  { config: urlDecoder, load: () => import("./url-decoder/Tool") },
  { config: base64Encoder, load: () => import("./base64-encoder/Tool") },
  { config: base64Decoder, load: () => import("./base64-decoder/Tool") },
  { config: htmlEncoder, load: () => import("./html-encoder/Tool") },
  { config: htmlDecoder, load: () => import("./html-decoder/Tool") },
  { config: stringEscape, load: () => import("./string-escape/Tool") },
  { config: stringUnescape, load: () => import("./string-unescape/Tool") },
  { config: unicodeEscape, load: () => import("./unicode-escape/Tool") },
  { config: unicodeUnescape, load: () => import("./unicode-unescape/Tool") },
  { config: slugifyText, load: () => import("./slugify-text/Tool") },
  { config: textReverser, load: () => import("./text-reverser/Tool") },
  { config: lineSorter, load: () => import("./line-sorter/Tool") },
  { config: wordCounter, load: () => import("./word-counter/Tool") },
  { config: caseConverter, load: () => import("./case-converter/Tool") },
  { config: removeDuplicateLines, load: () => import("./remove-duplicate-lines/Tool") },
  { config: sentenceCounter, load: () => import("./sentence-counter/Tool") },
  { config: textSorter, load: () => import("./text-sorter/Tool") },
  { config: removeExtraSpaces, load: () => import("./remove-extra-spaces/Tool") },
  { config: removeDuplicateWords, load: () => import("./remove-duplicate-words/Tool") },
  { config: textRepeater, load: () => import("./text-repeater/Tool") },
  { config: textToList, load: () => import("./text-to-list/Tool") },
  { config: listToText, load: () => import("./list-to-text/Tool") },
  { config: characterCounter, load: () => import("./character-counter/Tool") },
  { config: jwtDecoder, load: () => import("./jwt-decoder/Tool") },
  { config: queryStringParser, load: () => import("./query-string-parser/Tool") },
  { config: queryStringBuilder, load: () => import("./query-string-builder/Tool") },
  { config: uuidGenerator, load: () => import("./uuid-generator/Tool") },
  { config: percentageCalculator, load: () => import("./percentage-calculator/Tool") },
  { config: bmiCalculator, load: () => import("./bmi-calculator/Tool") },
  { config: averageCalculator, load: () => import("./average-calculator/Tool") },
  { config: discountCalculator, load: () => import("./discount-calculator/Tool") },
  { config: tipCalculator, load: () => import("./tip-calculator/Tool") },
  { config: loanCalculator, load: () => import("./loan-calculator/Tool") },
  { config: ageCalculator, load: () => import("./age-calculator/Tool") },
  { config: dateDifferenceCalculator, load: () => import("./date-difference-calculator/Tool") },
  { config: timeDurationCalculator, load: () => import("./time-duration-calculator/Tool") },
  { config: emiCalculator, load: () => import("./emi-calculator/Tool") },
  { config: mortgageCalculator, load: () => import("./mortgage-calculator/Tool") },
  { config: roiCalculator, load: () => import("./roi-calculator/Tool") },
  { config: breakEvenCalculator, load: () => import("./break-even-calculator/Tool") },
  { config: salesTaxCalculator, load: () => import("./sales-tax-calculator/Tool") },
  { config: fuelCostCalculator, load: () => import("./fuel-cost-calculator/Tool") },
  { config: compoundInterestCalculator, load: () => import("./compound-interest-calculator/Tool") },
  { config: profitMarginCalculator, load: () => import("./profit-margin-calculator/Tool") },
  { config: jsonFlatten, load: () => import("./json-flatten/Tool") },
  { config: jsonKeyExtractor, load: () => import("./json-key-extractor/Tool") },
  { config: jsonToQueryString, load: () => import("./json-to-query-string/Tool") },
  { config: yamlToJson, load: () => import("./yaml-to-json/Tool") },
  { config: yamlValidator, load: () => import("./yaml-validator/Tool") },
  { config: xmlMinifier, load: () => import("./xml-minifier/Tool") },
  { config: csvToXml, load: () => import("./csv-to-xml/Tool") },
  { config: csvFormatter, load: () => import("./csv-formatter/Tool") },
  { config: tsvConverter, load: () => import("./tsv-converter/Tool") },
  { config: csvColumnFilter, load: () => import("./csv-column-filter/Tool") },
  { config: csvColumnSorter, load: () => import("./csv-column-sorter/Tool") },
  { config: csvDuplicateRemover, load: () => import("./csv-duplicate-remover/Tool") },
  { config: csvRowCounter, load: () => import("./csv-row-counter/Tool") },
  { config: xmlFormatter, load: () => import("./xml-formatter/Tool") },
  { config: xmlToJson, load: () => import("./xml-to-json/Tool") },
  { config: envToJson, load: () => import("./env-to-json/Tool") },
  { config: cssMinifier, load: () => import("./css-minifier/Tool") },
  { config: sqlMinifier, load: () => import("./sql-minifier/Tool") },
  { config: cssBeautifier, load: () => import("./css-beautifier/Tool") },
  { config: htmlMinifier, load: () => import("./html-minifier/Tool") },
  { config: htmlBeautifier, load: () => import("./html-beautifier/Tool") },
  { config: jsMinifier, load: () => import("./js-minifier/Tool") },
  { config: jsBeautifier, load: () => import("./js-beautifier/Tool") },
  { config: jsObfuscator, load: () => import("./js-obfuscator/Tool") },
  { config: jsDeobfuscator, load: () => import("./js-deobfuscator/Tool") },
  { config: sqlFormatter, load: () => import("./sql-formatter/Tool") },
  { config: graphqlFormatter, load: () => import("./graphql-formatter/Tool") },
  { config: envFileFormatter, load: () => import("./env-file-formatter/Tool") },
  { config: curlToFetch, load: () => import("./curl-to-fetch/Tool") },
  { config: base58Encoder, load: () => import("./base58-encoder/Tool") },
  { config: base58Decoder, load: () => import("./base58-decoder/Tool") },
  { config: hexTextConverter, load: () => import("./hex-text-converter/Tool") },
  { config: binaryTextConverter, load: () => import("./binary-text-converter/Tool") },
  { config: textToMorse, load: () => import("./text-to-morse/Tool") },
  { config: morseToText, load: () => import("./morse-to-text/Tool") },
  { config: caesarCipher, load: () => import("./caesar-cipher/Tool") },
  { config: reverseWords, load: () => import("./reverse-words/Tool") },
  { config: xorEncrypt, load: () => import("./xor-encrypt/Tool") },
  { config: hmacGenerator, load: () => import("./hmac-generator/Tool") },
  { config: jwtExpiryChecker, load: () => import("./jwt-expiry-checker/Tool") },
  { config: checksumValidator, load: () => import("./checksum-validator/Tool") },
  { config: randomStringGenerator, load: () => import("./random-string-generator/Tool") },
  { config: randomNumberGenerator, load: () => import("./random-number-generator/Tool") },
  { config: saltGenerator, load: () => import("./salt-generator/Tool") },
  { config: secureTokenGenerator, load: () => import("./secure-token-generator/Tool") },
  { config: passwordStrengthAnalyzer, load: () => import("./password-strength-analyzer/Tool") },
  { config: uuidValidator, load: () => import("./uuid-validator/Tool") },
  { config: randomPasswordList, load: () => import("./random-password-list/Tool") },
  { config: palindromeChecker, load: () => import("./palindrome-checker/Tool") },
  { config: removePunctuation, load: () => import("./remove-punctuation/Tool") },
  { config: textPrefixSuffix, load: () => import("./text-prefix-suffix/Tool") },
  { config: textWrap, load: () => import("./text-wrap/Tool") },
  { config: textToSlug, load: () => import("./text-to-slug/Tool") },
  { config: textColumnFormatter, load: () => import("./text-column-formatter/Tool") },
  { config: titleCaseConverter, load: () => import("./title-case-converter/Tool") },
  { config: textStatistics, load: () => import("./text-statistics/Tool") },
  { config: wordFrequencyAnalyzer, load: () => import("./word-frequency-analyzer/Tool") },
  { config: keywordExtractor, load: () => import("./keyword-extractor/Tool") },
  { config: readingTimeCalculator, load: () => import("./reading-time-calculator/Tool") },
  { config: syllableCounter, load: () => import("./syllable-counter/Tool") },
  { config: sentenceComplexity, load: () => import("./sentence-complexity/Tool") },
  { config: keywordDensityAnalyzer, load: () => import("./keyword-density-analyzer/Tool") },
  { config: textSimilarityChecker, load: () => import("./text-similarity-checker/Tool") },
  { config: textEncodingDetector, load: () => import("./text-encoding-detector/Tool") },
  { config: unicodeInspector, load: () => import("./unicode-inspector/Tool") },
  { config: urlParser, load: () => import("./url-parser/Tool") },
  { config: httpHeaderParser, load: () => import("./http-header-parser/Tool") },
  { config: loremIpsumGenerator, load: () => import("./lorem-ipsum-generator/Tool") },
  { config: logFileFormatter, load: () => import("./log-file-formatter/Tool") },
  { config: cronExpressionParser, load: () => import("./cron-expression-parser/Tool") },
  { config: cssUnitConverter, load: () => import("./css-unit-converter/Tool") },
  { config: timestampConverter, load: () => import("./timestamp-converter/Tool") },
  { config: currencyConverter, load: () => import("./currency-converter/Tool") },
  { config: timeZoneConverter, load: () => import("./time-zone-converter/Tool") },
  { config: pageSpeedEstimator, load: () => import("./page-speed-estimator/Tool") },
  { config: compressPdf, load: () => import("./compress-pdf/Tool") },
  { config: optimizePdf, load: () => import("./optimize-pdf/Tool") },
  { config: compressImagesPdf, load: () => import("./compress-images-pdf/Tool") },
  { config: reducePdfResolution, load: () => import("./reduce-pdf-resolution/Tool") },
  { config: ocrPdf, load: () => import("./ocr-pdf/Tool") },
  { config: scanToPdf, load: () => import("./scan-to-pdf/Tool") },
  { config: mergePdf, load: () => import("./merge-pdf/Tool") },
  { config: rotatePdf, load: () => import("./rotate-pdf/Tool") },
  { config: splitPdf, load: () => import("./split-pdf/Tool") },
  { config: removePages, load: () => import("./remove-pages/Tool") },
  { config: extractPages, load: () => import("./extract-pages/Tool") },
  { config: organizePages, load: () => import("./organize-pages/Tool") },
  { config: addPageNumbers, load: () => import("./add-page-numbers/Tool") },
  { config: addWatermark, load: () => import("./add-watermark/Tool") },
  { config: flattenPdf, load: () => import("./flatten-pdf/Tool") },
  { config: protectPdf, load: () => import("./protect-pdf/Tool") },
  { config: unlockPdf, load: () => import("./unlock-pdf/Tool") },
  { config: pdfMetadataEditor, load: () => import("./pdf-metadata-editor/Tool") },
  { config: addPdfPermissions, load: () => import("./add-pdf-permissions/Tool") },
  { config: removePdfRestrictions, load: () => import("./remove-pdf-restrictions/Tool") },
  { config: duplicatePdfPages, load: () => import("./duplicate-pdf-pages/Tool") },
  { config: insertPagePdf, load: () => import("./insert-page-pdf/Tool") },
  { config: replacePdfPage, load: () => import("./replace-pdf-page/Tool") },
  { config: cropPdf, load: () => import("./crop-pdf/Tool") },
  { config: pdfPageSizeChanger, load: () => import("./pdf-page-size-changer/Tool") },
  { config: addHeaderFooter, load: () => import("./add-header-footer/Tool") },
  { config: jpgToPdf, load: () => import("./jpg-to-pdf/Tool") },
  { config: repairPdf, load: () => import("./repair-pdf/Tool") },
  { config: pdfBookmarkEditor, load: () => import("./pdf-bookmark-editor/Tool") },
  { config: pngToPdf, load: () => import("./png-to-pdf/Tool") },
  { config: pdfPageShuffle, load: () => import("./pdf-page-shuffle/Tool") },
  { config: pdfBookletCreator, load: () => import("./pdf-booklet-creator/Tool") },
  { config: addBackgroundPdf, load: () => import("./add-background-pdf/Tool") },
  { config: splitPdfBySize, load: () => import("./split-pdf-by-size/Tool") },
  { config: cleanPdf, load: () => import("./clean-pdf/Tool") },
  { config: removeHiddenData, load: () => import("./remove-hidden-data/Tool") },
  { config: removeUnusedObjects, load: () => import("./remove-unused-objects/Tool") },
  { config: pdfLinkExtractor, load: () => import("./pdf-link-extractor/Tool") },
  { config: pdfBookmarkExtractor, load: () => import("./pdf-bookmark-extractor/Tool") },
  { config: extractPdfFormData, load: () => import("./extract-pdf-form-data/Tool") },
  { config: pdfPageSizeChecker, load: () => import("./pdf-page-size-checker/Tool") },
  { config: pdfPageCounter, load: () => import("./pdf-page-counter/Tool") },
  { config: pdfFileSizeChecker, load: () => import("./pdf-file-size-checker/Tool") },
  { config: pdfFontExtractor, load: () => import("./pdf-font-extractor/Tool") },
  { config: pdfWordCounter, load: () => import("./pdf-word-counter/Tool") },
  { config: pdfStructureViewer, load: () => import("./pdf-structure-viewer/Tool") },
  { config: pdfAccessibilityChecker, load: () => import("./pdf-accessibility-checker/Tool") },
  { config: pdfBlankPageRemover, load: () => import("./pdf-blank-page-remover/Tool") },
  { config: batchPdfRenamer, load: () => import("./batch-pdf-renamer/Tool") },
  { config: addImageToPdf, load: () => import("./add-image-to-pdf/Tool") },
  { config: securePdfSharing, load: () => import("./secure-pdf-sharing/Tool") },
  { config: optimizePdfPrinting, load: () => import("./optimize-pdf-printing/Tool") },
  { config: addShapesPdf, load: () => import("./add-shapes-pdf/Tool") },
  { config: addArrowsPdf, load: () => import("./add-arrows-pdf/Tool") },
  { config: highlightPdf, load: () => import("./highlight-pdf/Tool") },
  { config: underlinePdfText, load: () => import("./underline-pdf-text/Tool") },
  { config: strikethroughPdfText, load: () => import("./strikethrough-pdf-text/Tool") },
  { config: extractImagesPdf, load: () => import("./extract-images-pdf/Tool") },
  { config: comparePdf, load: () => import("./compare-pdf/Tool") },
  { config: pdfToJpg, load: () => import("./pdf-to-jpg/Tool") },
  { config: pdfToPng, load: () => import("./pdf-to-png/Tool") },
  { config: pdfThumbnailGenerator, load: () => import("./pdf-thumbnail-generator/Tool") },
  { config: redactPdf, load: () => import("./redact-pdf/Tool") },
  { config: digitalSignatureValidator, load: () => import("./digital-signature-validator/Tool") },
  { config: signPdf, load: () => import("./sign-pdf/Tool") },
  { config: pdfToPdfa, load: () => import("./pdf-to-pdfa/Tool") },
  { config: editPdf, load: () => import("./edit-pdf/Tool") },
  { config: removeWatermarkPdf, load: () => import("./remove-watermark-pdf/Tool") },
  { config: removeBackgroundPdf, load: () => import("./remove-background-pdf/Tool") },
  { config: replaceTextPdf, load: () => import("./replace-text-pdf/Tool") },
  { config: metaTagAnalyzer, load: () => import("./meta-tag-analyzer/Tool") },
  { config: serpPreview, load: () => import("./serp-preview/Tool") },
  { config: robotsTxtTester, load: () => import("./robots-txt-tester/Tool") },
  { config: htmlSitemapGenerator, load: () => import("./html-sitemap-generator/Tool") },
  { config: cssAnalyzer, load: () => import("./css-analyzer/Tool") },
  { config: jsDependencyAnalyzer, load: () => import("./js-dependency-analyzer/Tool") },
  { config: xmlToCsv, load: () => import("./xml-to-csv/Tool") },
  { config: jsonToTable, load: () => import("./json-to-table/Tool") },
  { config: unitConverter, load: () => import("./unit-converter/Tool") },
  { config: lengthConverter, load: () => import("./length-converter/Tool") },
  { config: weightConverter, load: () => import("./weight-converter/Tool") },
  { config: temperatureConverter, load: () => import("./temperature-converter/Tool") },
  { config: areaConverter, load: () => import("./area-converter/Tool") },
  { config: speedConverter, load: () => import("./speed-converter/Tool") },
  { config: timeConverter, load: () => import("./time-converter/Tool") },
  { config: dataStorageConverter, load: () => import("./data-storage-converter/Tool") },
  { config: httpStatusLookup, load: () => import("./http-status-lookup/Tool") },
  { config: mimeTypeFinder, load: () => import("./mime-type-finder/Tool") },
  { config: userAgentParser, load: () => import("./user-agent-parser/Tool") },
  { config: ipAddressInspector, load: () => import("./ip-address-inspector/Tool") },
  { config: colorCodeConverter, load: () => import("./color-code-converter/Tool") },
  { config: wcagColorPair, load: () => import("./wcag-color-pair/Tool") },
  { config: colorAccessibilityChecker, load: () => import("./color-accessibility-checker/Tool") },
  { config: tintShadeGenerator, load: () => import("./tint-shade-generator/Tool") },
  { config: colorHarmonyGenerator, load: () => import("./color-harmony-generator/Tool") },
  { config: randomColorGenerator, load: () => import("./random-color-generator/Tool") },
  { config: cssButtonGenerator, load: () => import("./css-button-generator/Tool") },
  { config: cssLoaderGenerator, load: () => import("./css-loader-generator/Tool") },
  { config: shadowLayerGenerator, load: () => import("./shadow-layer-generator/Tool") },
  { config: svgBlobGenerator, load: () => import("./svg-blob-generator/Tool") },
  { config: imageColorInverter, load: () => import("./image-color-inverter/Tool") },
  { config: imageEdgeDetector, load: () => import("./image-edge-detector/Tool") },
  { config: imageHistogram, load: () => import("./image-histogram/Tool") },
  { config: imageChannelSplitter, load: () => import("./image-channel-splitter/Tool") },
  { config: imageGamma, load: () => import("./image-gamma/Tool") },
  { config: imageThreshold, load: () => import("./image-threshold/Tool") },
  { config: imagePosterize, load: () => import("./image-posterize/Tool") },
  { config: imageColorQuantizer, load: () => import("./image-color-quantizer/Tool") },
  { config: imageOrientationFixer, load: () => import("./image-orientation-fixer/Tool") },
  { config: adjustBrightness, load: () => import("./adjust-brightness/Tool") },
  { config: adjustContrast, load: () => import("./adjust-contrast/Tool") },
  { config: imageSaturation, load: () => import("./image-saturation/Tool") },
  { config: blurImage, load: () => import("./blur-image/Tool") },
  { config: sharpenImage, load: () => import("./sharpen-image/Tool") },
  { config: imagePixelate, load: () => import("./image-pixelate/Tool") },
  { config: imageBackgroundBlur, load: () => import("./image-background-blur/Tool") },
  { config: imageFilters, load: () => import("./image-filters/Tool") },
  { config: svgPatternGenerator, load: () => import("./svg-pattern-generator/Tool") },
  { config: colorPaletteGenerator, load: () => import("./color-palette-generator/Tool") },
  { config: pngToJpg, load: () => import("./png-to-jpg/Tool") },
  { config: jpgToPng, load: () => import("./jpg-to-png/Tool") },
  { config: webpToJpg, load: () => import("./webp-to-jpg/Tool") },
  { config: webpToPng, load: () => import("./webp-to-png/Tool") },
  { config: jpgToWebp, load: () => import("./jpg-to-webp/Tool") },
  { config: pngToWebp, load: () => import("./png-to-webp/Tool") },
  { config: gifToJpg, load: () => import("./gif-to-jpg/Tool") },
  { config: bmpToPng, load: () => import("./bmp-to-png/Tool") },
  { config: imageRotator, load: () => import("./image-rotator/Tool") },
  { config: imageFlipper, load: () => import("./image-flipper/Tool") },
  { config: imageBorder, load: () => import("./image-border/Tool") },
  { config: imageTransparencyChecker, load: () => import("./image-transparency-checker/Tool") },
  { config: imageFormatDetector, load: () => import("./image-format-detector/Tool") },
  { config: imageDpiChecker, load: () => import("./image-dpi-checker/Tool") },
  { config: excelToCsv, load: () => import("./excel-to-csv/Tool") },
  { config: excelToJson, load: () => import("./excel-to-json/Tool") },
  { config: excelSheetSplitter, load: () => import("./excel-sheet-splitter/Tool") },
  { config: excelSheetMerger, load: () => import("./excel-sheet-merger/Tool") },
  { config: excelFormulaExtractor, load: () => import("./excel-formula-extractor/Tool") },
  { config: csvToExcel, load: () => import("./csv-to-excel/Tool") },
  { config: imageCompressor, load: () => import("./image-compressor/Tool") },
  { config: jpgCompressor, load: () => import("./jpg-compressor/Tool") },
  { config: pngCompressor, load: () => import("./png-compressor/Tool") },
  { config: webpCompressor, load: () => import("./webp-compressor/Tool") },
  { config: imageMetadataViewer, load: () => import("./image-metadata-viewer/Tool") },
  { config: removeImageMetadata, load: () => import("./remove-image-metadata/Tool") },
  { config: imageColorPalette, load: () => import("./image-color-palette/Tool") },
  { config: wordCompressor, load: () => import("./word-compressor/Tool") },
  { config: wordToHtml, load: () => import("./word-to-html/Tool") },
  { config: imageConverter, load: () => import("./image-converter/Tool") },
  { config: heicToJpg, load: () => import("./heic-to-jpg/Tool") },
  { config: heicToPng, load: () => import("./heic-to-png/Tool") },
  { config: imageResizer, load: () => import("./image-resizer/Tool") },
  { config: imageUpscaler, load: () => import("./image-upscaler/Tool") },
  { config: imageCropper, load: () => import("./image-cropper/Tool") },
  { config: removeBackground, load: () => import("./remove-background/Tool") },
  { config: addTextToPhoto, load: () => import("./add-text-to-photo/Tool") },
  { config: photoCollage, load: () => import("./photo-collage/Tool") },
  { config: instagramStoryMaker, load: () => import("./instagram-story-maker/Tool") },
  { config: textToSpeech, load: () => import("./text-to-speech/Tool") },
  { config: speechToText, load: () => import("./speech-to-text/Tool") },
  { config: annotatePdf, load: () => import("./annotate-pdf/Tool") },
  { config: pdfMarkupTool, load: () => import("./pdf-markup-tool/Tool") },
  { config: fillPdfForms, load: () => import("./fill-pdf-forms/Tool") },
  { config: createFillablePdf, load: () => import("./create-fillable-pdf/Tool") },
  { config: pdfToWord, load: () => import("./pdf-to-word/Tool") },
  { config: pdfToExcel, load: () => import("./pdf-to-excel/Tool") },
  { config: pdfToPpt, load: () => import("./pdf-to-ppt/Tool") },
  { config: htmlToPdf, load: () => import("./html-to-pdf/Tool") },
  { config: wordToPdf, load: () => import("./word-to-pdf/Tool") },
  { config: pptToPdf, load: () => import("./ppt-to-pdf/Tool") },
  { config: drawOnPdf, load: () => import("./draw-on-pdf/Tool") },
  { config: batchPdfConverter, load: () => import("./batch-pdf-converter/Tool") },
  { config: excelToPdf, load: () => import("./excel-to-pdf/Tool") },
  { config: emailToPdf, load: () => import("./email-to-pdf/Tool") },
  { config: wordToTxt, load: () => import("./word-to-txt/Tool") },
  { config: wordToJpg, load: () => import("./word-to-jpg/Tool") },
  { config: wordToPng, load: () => import("./word-to-png/Tool") },
  { config: wordSplitter, load: () => import("./word-splitter/Tool") },
  { config: wordPageExtractor, load: () => import("./word-page-extractor/Tool") },
  { config: pptSplitter, load: () => import("./ppt-splitter/Tool") },
  { config: pptToImages, load: () => import("./ppt-to-images/Tool") },
  { config: pptCompressor, load: () => import("./ppt-compressor/Tool") },
  { config: bulkPdfCompression, load: () => import("./bulk-pdf-compression/Tool") },
  { config: markdownToHtml, load: () => import("./markdown-to-html/Tool") },
  { config: htmlToMarkdown, load: () => import("./html-to-markdown/Tool") },
  { config: markdownPreview, load: () => import("./markdown-preview/Tool") },
  { config: markdownTableGenerator, load: () => import("./markdown-table-generator/Tool") },
  { config: textDiffChecker, load: () => import("./text-diff-checker/Tool") },
  { config: unixTimeConverter, load: () => import("./unix-time-converter/Tool") },
  { config: httpRequestBuilder, load: () => import("./http-request-builder/Tool") },
  { config: fileIntegrityChecker, load: () => import("./file-integrity-checker/Tool") },
  { config: scientificCalculator, load: () => import("./scientific-calculator/Tool") },
  { config: qrCodeGenerator, load: () => import("./qr-code-generator/Tool") },
  { config: barcodeGenerator, load: () => import("./barcode-generator/Tool") },
  { config: borderRadiusGenerator, load: () => import("./border-radius-generator/Tool") },
  { config: gradientGenerator, load: () => import("./gradient-generator/Tool") },
  { config: cssShadowGenerator, load: () => import("./css-shadow-generator/Tool") },
  { config: emojiPicker, load: () => import("./emoji-picker/Tool") },
  { config: flexboxPlayground, load: () => import("./flexbox-playground/Tool") },
  { config: cssGridGenerator, load: () => import("./css-grid-generator/Tool") },
  { config: bezierEasingVisualizer, load: () => import("./bezier-easing-visualizer/Tool") },
  { config: cssFilterGenerator, load: () => import("./css-filter-generator/Tool") },
  { config: glassmorphismGenerator, load: () => import("./glassmorphism-generator/Tool") },
  { config: neumorphismGenerator, load: () => import("./neumorphism-generator/Tool") },
  { config: cssScrollbarStyler, load: () => import("./css-scrollbar-styler/Tool") },
  { config: cssClipPathGenerator, load: () => import("./css-clip-path-generator/Tool") },
  { config: cssResetGenerator, load: () => import("./css-reset-generator/Tool") },
  { config: nthChildVisualizer, load: () => import("./nth-child-visualizer/Tool") },
  { config: cssAnimationGenerator, load: () => import("./css-animation-generator/Tool") },
  { config: cssKeyframeTimeline, load: () => import("./css-keyframe-timeline/Tool") },
  { config: cssGradientAnimator, load: () => import("./css-gradient-animator/Tool") },
  { config: cssCardGenerator, load: () => import("./css-card-generator/Tool") },
  { config: jsonFormatter, load: () => import("./json-formatter/Tool") },
  { config: regexTester, load: () => import("./regex-tester/Tool") },
  { config: findAndReplace, load: () => import("./find-and-replace/Tool") },
  { config: svgPathEditor, load: () => import("./svg-path-editor/Tool") },
  { config: svgPolygonGenerator, load: () => import("./svg-polygon-generator/Tool") },
  { config: fontPairingVisualizer, load: () => import("./font-pairing-visualizer/Tool") },
  { config: jsonToExcel, load: () => import("./json-to-excel/Tool") },
  { config: colorBlindnessSimulator, load: () => import("./color-blindness-simulator/Tool") },
  { config: imageWatermarkPreviewer, load: () => import("./image-watermark-previewer/Tool") },
  { config: faviconPreview, load: () => import("./favicon-preview/Tool") },
  { config: svgToPng, load: () => import("./svg-to-png/Tool") },
  { config: svgToJpg, load: () => import("./svg-to-jpg/Tool") },
];

export const toolConfigs = TOOL_REGISTRY.map((t) => t.config);
export const getToolConfig = (slug: string) => toolConfigs.find((c) => c.slug === slug);
/** Tools that are not fully local, each with its own sentence on what leaves the device. */
export const toolsUsingOutsideServices = toolConfigs.filter((c) => c.outside);
/** One sentence naming them, for site-wide privacy statements. */
export const outsideServicesSentence = () => {
  const names = toolsUsingOutsideServices.map((c) => c.name);
  if (names.length === 0) return "";
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `${list} ${names.length === 1 ? "uses a service" : "use services"} of your browser or the web, and ${names.length === 1 ? "its page says" : "their pages say"} what is sent and to whom.`;
};

/** Routes for App.tsx (path + lazy loader). */
export const toolRoutes = TOOL_REGISTRY.map((t) => ({ path: `/${t.config.slug}`, load: t.load }));

/** Menu entries grouped by category. */
export const toolMenu = toolConfigs.reduce<Record<string, { name: string; href: string; tier: string }[]>>((acc, c) => {
  (acc[c.category] ||= []).push({ name: c.name, href: `/${c.slug}`, tier: c.tier });
  return acc;
}, {});

/** Search index entries. */
export const toolSearchIndex = toolConfigs.map((c) => ({
  slug: c.slug,
  href: `/${c.slug}`,
  title: c.name,
  description: c.description,
  category: c.category,
  terms: [c.name, ...c.keywords].map((k) => k.toLowerCase()),
}));

/** Sitemap data. */
export const toolSitemapEntries = toolConfigs.map((c) => ({
  path: `/${c.slug}`,
  changefreq: "weekly" as const,
  priority: "0.8",
}));

/** QA page data: what each tool should accept and produce. */
export const toolQaData = toolConfigs.map((c) => ({
  slug: c.slug,
  name: c.name,
  route: `/${c.slug}`,
  accept: c.input.accept,
  minFiles: c.input.minFiles ?? 1,
  maxFiles: c.input.maxFiles ?? 1,
  outputMime: c.output.mime,
  privacy: c.privacy,
  hasFaq: c.faq.length > 0,
  hasHowTo: c.howToSteps.length > 0,
}));
