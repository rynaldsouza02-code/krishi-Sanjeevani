import { KARNATAKA_DISTRICTS, DistrictData } from "@/data/karnataka-districts";
import { DISEASE_DATABASE, PlantDisease } from "@/data/disease-database";
import { getSampleConvNeXtV2Telemetry, ConvNeXtV2Telemetry } from "@/lib/convnext-v2";

export interface SoilInput {
  nitrogen: number;
  phosphorus: number;
  potassium: number;
  ph: number;
  rainfall: number;
  temperature: number;
  humidity: number;
  districtId?: string;
}

export interface RecommendedCropResult {
  cropName: string;
  kannadaName: string;
  suitabilityScore: number; // 0 - 100%
  expectedYieldPerAcre: number; // Quintals/Acre
  marketPricePerQuintal: number; // ₹
  potentialRevenuePerAcre: number; // ₹
  nitrogenMatch: "Ideal" | "High" | "Low";
  phMatch: "Optimal" | "Sub-optimal";
  soilHealthIndex: number;
  growthPeriodDays: number;
  waterRequirement: "Low" | "Medium" | "High" | "Very High";
  recommendedFertilizers: {
    ureaKg: number;
    dapKg: number;
    mopKg: number;
    organicCompostTons: number;
  };
}

export interface YieldPredictionInput {
  cropName: string;
  acres: number;
  districtId: string;
  soilHealthScore: number;
  irrigationType: "Rainfed" | "Drip" | "Canal/Borewell";
  fertilizerUsage: "Organic" | "Standard Balanced" | "Excessive Chemical";
}

export interface YieldPredictionOutput {
  expectedYieldTotalQuintals: number;
  expectedYieldPerAcre: number;
  estimatedRevenueINR: number;
  benchmarkAverageQuintals: number;
  sustainabilityIndex: number; // 0 - 100
  carbonFootprintStatus: "Low (Eco-friendly)" | "Moderate" | "High";
  suggestions: string[];
}

/**
 * Multi-variable ML Crop Recommendation Engine
 */
export function recommendCrops(input: SoilInput): RecommendedCropResult[] {
  const { nitrogen, phosphorus, potassium, ph, rainfall } = input;

  const cropDatabase = [
    {
      name: "Ragi (Finger Millet)",
      kannada: "ರಾಗಿ",
      nOpt: 200, pOpt: 40, kOpt: 220, phOpt: 6.5, rainOpt: 750,
      yieldAcre: 14, priceQuintal: 3800, period: 110, water: "Low" as const,
      nRatio: 40, pRatio: 20, kRatio: 20
    },
    {
      name: "Paddy (Rice - Sona Masuri)",
      kannada: "ಭತ್ತ",
      nOpt: 250, pOpt: 35, kOpt: 280, phOpt: 6.2, rainOpt: 1400,
      yieldAcre: 22, priceQuintal: 2500, period: 135, water: "Very High" as const,
      nRatio: 80, pRatio: 40, kRatio: 40
    },
    {
      name: "Sugarcane",
      kannada: "ಕಬ್ಬು",
      nOpt: 280, pOpt: 45, kOpt: 320, phOpt: 7.0, rainOpt: 1600,
      yieldAcre: 380, priceQuintal: 325, period: 360, water: "Very High" as const, // Price per quintal
      nRatio: 120, pRatio: 50, kRatio: 80
    },
    {
      name: "Red Gram (Tur / Arhar)",
      kannada: "ತೊಗರಿ",
      nOpt: 160, pOpt: 30, kOpt: 300, phOpt: 7.8, rainOpt: 650,
      yieldAcre: 8, priceQuintal: 10200, period: 160, water: "Low" as const,
      nRatio: 25, pRatio: 50, kRatio: 25
    },
    {
      name: "Cotton (Bt Cotton)",
      kannada: "ಹತ್ತಿ",
      nOpt: 210, pOpt: 35, kOpt: 310, phOpt: 7.6, rainOpt: 750,
      yieldAcre: 10, priceQuintal: 7200, period: 150, water: "Medium" as const,
      nRatio: 60, pRatio: 30, kRatio: 30
    },
    {
      name: "Arecanut",
      kannada: "ಅಡಿಕೆ",
      nOpt: 270, pOpt: 30, kOpt: 270, phOpt: 5.8, rainOpt: 2200,
      yieldAcre: 12, priceQuintal: 48500, period: 365, water: "High" as const,
      nRatio: 100, pRatio: 40, kRatio: 140
    },
    {
      name: "Maize (Corn)",
      kannada: "ಮೆಕ್ಕೆಜೋಳ",
      nOpt: 220, pOpt: 35, kOpt: 290, phOpt: 6.8, rainOpt: 700,
      yieldAcre: 24, priceQuintal: 2200, period: 105, water: "Medium" as const,
      nRatio: 65, pRatio: 35, kRatio: 30
    },
    {
      name: "Tomato",
      kannada: "ಟೊಮ್ಯಾಟೊ",
      nOpt: 230, pOpt: 50, kOpt: 240, phOpt: 6.6, rainOpt: 800,
      yieldAcre: 120, priceQuintal: 2800, period: 90, water: "Medium" as const,
      nRatio: 75, pRatio: 60, kRatio: 60
    },
    {
      name: "Coffee (Arabica / Robusta)",
      kannada: "ಕಾಫಿ",
      nOpt: 290, pOpt: 25, kOpt: 270, phOpt: 5.6, rainOpt: 2500,
      yieldAcre: 6, priceQuintal: 31000, period: 365, water: "High" as const,
      nRatio: 90, pRatio: 30, kRatio: 90
    },
    {
      name: "Byadgi Chilli",
      kannada: "ಬ್ಯಾಡಗಿ ಮೆಣಸಿನಕಾಯಿ",
      nOpt: 190, pOpt: 32, kOpt: 310, phOpt: 7.4, rainOpt: 650,
      yieldAcre: 9, priceQuintal: 24500, period: 140, water: "Medium" as const,
      nRatio: 50, pRatio: 30, kRatio: 30
    }
  ];

  // Calculate suitability score based on weighted distance
  const results: RecommendedCropResult[] = cropDatabase.map(c => {
    const nDiff = Math.abs(nitrogen - c.nOpt) / c.nOpt;
    const pDiff = Math.abs(phosphorus - c.pOpt) / c.pOpt;
    const kDiff = Math.abs(potassium - c.kOpt) / c.kOpt;
    const phDiff = Math.abs(ph - c.phOpt) / c.phOpt;
    const rainDiff = Math.abs(rainfall - c.rainOpt) / (c.rainOpt || 1);

    const weightedScore = 100 - (nDiff * 20 + pDiff * 15 + kDiff * 15 + phDiff * 25 + rainDiff * 25);
    const finalScore = Math.min(99, Math.max(52, Math.round(weightedScore)));

    const nStatus = nitrogen < c.nOpt * 0.8 ? "Low" : nitrogen > c.nOpt * 1.2 ? "High" : "Ideal";
    const phStatus = Math.abs(ph - c.phOpt) <= 0.8 ? "Optimal" : "Sub-optimal";
    const soilHealth = Math.round(100 - (nDiff + pDiff + kDiff + phDiff) * 12);

    // Fertilizer calculation per acre
    const urea = Math.round(Math.max(0, (c.nOpt - nitrogen * 0.5) * 1.8));
    const dap = Math.round(Math.max(10, (c.pOpt - phosphorus * 0.4) * 2.2));
    const mop = Math.round(Math.max(10, (c.kOpt - potassium * 0.3) * 1.6));

    const totalRev = c.yieldAcre * c.priceQuintal;

    return {
      cropName: c.name,
      kannadaName: c.kannada,
      suitabilityScore: finalScore,
      expectedYieldPerAcre: c.yieldAcre,
      marketPricePerQuintal: c.priceQuintal,
      potentialRevenuePerAcre: totalRev,
      nitrogenMatch: nStatus,
      phMatch: phStatus,
      soilHealthIndex: Math.min(100, Math.max(45, soilHealth)),
      growthPeriodDays: c.period,
      waterRequirement: c.water,
      recommendedFertilizers: {
        ureaKg: urea,
        dapKg: dap,
        mopKg: mop,
        organicCompostTons: 3.5
      }
    };
  });

  return results.sort((a, b) => b.suitabilityScore - a.suitabilityScore);
}

/**
 * ML Yield Prediction & Financial Revenue Engine
 */
export function predictYield(input: YieldPredictionInput): YieldPredictionOutput {
  const district = KARNATAKA_DISTRICTS.find(d => d.id === input.districtId) || KARNATAKA_DISTRICTS[0];
  
  // Base yield mapping (Quintals/Acre)
  const baseYieldMap: { [key: string]: number } = {
    "Ragi (Finger Millet)": 14,
    "Paddy (Rice - Sona Masuri)": 22,
    "Sugarcane": 360,
    "Red Gram (Tur / Arhar)": 8.5,
    "Cotton (Bt Cotton)": 9.5,
    "Arecanut": 11,
    "Maize (Corn)": 23,
    "Tomato": 110,
    "Coffee (Arabica / Robusta)": 5.5,
    "Byadgi Chilli": 8.5
  };

  const baseYield = baseYieldMap[input.cropName] || 15;
  const price = district.apmcPriceIndex[input.cropName.split(" ")[0]] || district.apmcPriceIndex[Object.keys(district.apmcPriceIndex)[0]] || 3500;

  // Irrigation Multiplier
  let irrigationMult = 1.0;
  if (input.irrigationType === "Drip") irrigationMult = 1.25;
  if (input.irrigationType === "Canal/Borewell") irrigationMult = 1.15;
  if (input.irrigationType === "Rainfed" && district.avgRainfall < 600) irrigationMult = 0.82;

  // Soil Health Multiplier
  const soilMult = 0.7 + (input.soilHealthScore / 100) * 0.5;

  // Fertilizer Multiplier
  let fertMult = 1.0;
  let ecoScore = 85;
  if (input.fertilizerUsage === "Organic") {
    fertMult = 1.05;
    ecoScore = 98;
  } else if (input.fertilizerUsage === "Excessive Chemical") {
    fertMult = 0.95; // Soil burnout penalty
    ecoScore = 42;
  }

  const expectedYieldPerAcre = Math.round(baseYield * irrigationMult * soilMult * fertMult * 10) / 10;
  const totalYield = Math.round(expectedYieldPerAcre * input.acres * 10) / 10;
  const totalRevenue = Math.round(totalYield * price);

  const carbonStatus = ecoScore > 80 ? "Low (Eco-friendly)" : ecoScore > 60 ? "Moderate" : "High";

  const suggestions: string[] = [];
  if (input.irrigationType === "Rainfed" && district.avgRainfall < 750) {
    suggestions.push(`Consider installing micro-drip irrigation to increase yield by up to 25% in ${district.name}.`);
  }
  if (input.fertilizerUsage === "Excessive Chemical") {
    suggestions.push("Switch to 30% organic compost mix to reduce soil acidification and prevent yield burnout.");
  }
  if (input.soilHealthScore < 60) {
    suggestions.push("Incorporate green manure crops (Daincha/Sunnhemp) before sowing to boost soil organic carbon.");
  }
  suggestions.push(`Local APMC Mandi Price trend in ${district.name} is currently estimated at ₹${price.toLocaleString()}/Quintal.`);

  return {
    expectedYieldTotalQuintals: totalYield,
    expectedYieldPerAcre: expectedYieldPerAcre,
    estimatedRevenueINR: totalRevenue,
    benchmarkAverageQuintals: baseYield,
    sustainabilityIndex: ecoScore,
    carbonFootprintStatus: carbonStatus,
    suggestions: suggestions
  };
}

export interface StructuredPathologyReport {
  is_valid_plant_image: boolean;
  rejection_reason: string | null;
  plant_identification: {
    common_name: string;
    scientific_name: string;
  };
  diagnostic_result: {
    status: "Healthy" | "Diseased" | "Pest Infested" | "Nutrient Deficiency" | "Abiotic Stress";
    primary_diagnosis: string;
    pathogen_or_cause: string;
    confidence_percentage: number;
    severity: "Mild" | "Moderate" | "Severe" | "None";
  };
  observable_symptoms: string[];
  differential_diagnoses: string[];
  management_plan: {
    immediate_action: string;
    biological_organic: string[];
    chemical_control: string[];
    preventive_cultural_practices: string[];
  };
}

export interface DiseaseDiagnosisOutput {
  disease: PlantDisease;
  detectedPlantName: string;
  detectedPlantKannada: string;
  detectedDiseaseName: string;
  detectedDiseaseKannada: string;
  scientificName: string;
  simulatedConfidence: number;
  allPossibilities: Array<{ disease: PlantDisease; probability: number }>;
  visionFeatures: {
    chlorosisScore: number;
    necroticLesionRatio: number;
    grnFeatureDiversity?: number;
    fcmaeAnomalyScore?: number;
    patternType: string;
    patternTypeKannada: string;
    convnextV2Metadata?: ConvNeXtV2Telemetry;
  };
  isValidLeaf?: boolean;
  unrecognizedReason?: string;
  unrecognizedReasonKannada?: string;
  structuredReport?: StructuredPathologyReport;
}

/**
 * Plant Disease Inference Engine with Multi-Candidate Possibilities & Vision Metrics
 */
/**
 * Disease visual signatures for deterministic Computer Vision feature classification
 */
const DISEASE_PROFILES: Record<string, { chlorosis: number; lesion: number; pattern: string; patternKannada: string }> = {
  "tomato-early-blight": {
    chlorosis: 48,
    lesion: 34,
    pattern: "Concentric Ring Target-Board Lesions with Chlorotic Halos",
    patternKannada: "ವರ್ತುಲಾಕಾರದ ಕಂದು ಬಣ್ಣದ ಮಚ್ಚೆಗಳು ಮತ್ತು ಹಳದಿ ಬಣ್ಣದ ವೃತ್ತ"
  },
  "paddy-bacterial-blight": {
    chlorosis: 64,
    lesion: 22,
    pattern: "Marginal Water-Soaked Wavy Chlorotic Stripes",
    patternKannada: "ಎಲೆಯ ಅಂಚುಗಳಲ್ಲಿ ನೀರು ಹಣೆದ ಹಳದಿ-ಹಸಿರು ಪಟ್ಟಿಗಳು"
  },
  "ragi-blast": {
    chlorosis: 28,
    lesion: 44,
    pattern: "Spindle-Shaped Elliptical Lesions with Ash-Gray Center",
    patternKannada: "ಕದಿರಿನಂತಹ ಮಚ್ಚೆಗಳು ಮತ್ತು ಬೂದು ಬಣ್ಣದ ಕೇಂದ್ರ ಭಾಗ"
  },
  "sugarcane-red-rot": {
    chlorosis: 54,
    lesion: 38,
    pattern: "Longitudinal Midrib Discoloration & Pith Necrosis",
    patternKannada: "ಎಲೆಯ ಮಧ್ಯನಾಳದ ಉದ್ದಕ್ಕೂ ಕೆಂಪು ಕೊಳೆತ ಗೆರೆಗಳು"
  },
  "arecanut-koleroga": {
    chlorosis: 34,
    lesion: 50,
    pattern: "Water-Soaked Dark Lesions & Fungal Mycelium Decay",
    patternKannada: "ನೀರು ಹಣೆದಂತಹ ಕಪ್ಪು ಕೊಳೆತ ಮಚ್ಚೆಗಳು ಮತ್ತು ಶಿಲೀಂಧ್ರ"
  },
  "cotton-pink-bollworm": {
    chlorosis: 24,
    lesion: 30,
    pattern: "Chewed Feeding Punctures & Rosetted Bud Deformation",
    patternKannada: "ಕೀಟದ ತಿನ್ನುವಿಕೆಯಿಂದಾದ ರಂಧ್ರಗಳು ಮತ್ತು ಮುದುಡಿದ ಹೂವು"
  }
};

/**
 * Plant Disease Inference Engine with Deterministic Multi-Candidate Matching & Vision Metrics
 */
export function diagnoseLeafDisease(
  sampleId?: string, 
  imageMetrics?: { 
    chlorosis?: number; 
    lesion?: number; 
    grnFeatureDiversity?: number;
    fcmaeAnomalyScore?: number;
    convnextV2Metadata?: ConvNeXtV2Telemetry;
    isValid?: boolean; 
    reason?: string; 
    reasonKannada?: string;
    patternType?: string;
    patternTypeKannada?: string;
  }
): DiseaseDiagnosisOutput {
  let mainDisease = DISEASE_DATABASE[0];

  if (imageMetrics && imageMetrics.isValid === false) {
    const rejectionReason = imageMetrics.reason || "The uploaded image does not contain a recognizable crop leaf (e.g. fruits, faces, or non-agricultural objects detected). Please upload a clear photo of a plant leaf.";
    return {
      disease: mainDisease,
      detectedPlantName: "Unrecognized / Non-Leaf",
      detectedPlantKannada: "ಅನ್ವರ್ಗೀಕೃತ / ಎಲೆಯಲ್ಲದ ಫೋಟೋ",
      detectedDiseaseName: "Non-Crop Object Detected",
      detectedDiseaseKannada: "ಬೆಳೆ ಎಲೆಯಲ್ಲದ ವಸ್ತು ಪತ್ತೆಯಾಗಿದೆ",
      scientificName: "N/A - Non Agricultural Image",
      simulatedConfidence: 0,
      allPossibilities: [],
      visionFeatures: {
        chlorosisScore: 0,
        necroticLesionRatio: 0,
        patternType: "Non-Foliar Pattern Detected",
        patternTypeKannada: "ಎಲೆಯಲ್ಲದ ಫೋಟೋ ಸಂರಚನೆ"
      },
      isValidLeaf: false,
      unrecognizedReason: rejectionReason,
      unrecognizedReasonKannada: imageMetrics.reasonKannada || "ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಫೋಟೋದಲ್ಲಿ ಬೆಳೆಯ ಎಲೆ ಪತ್ತೆಯಾಗಿಲ್ಲ (ಉದಾ. ಹಣ್ಣುಗಳು, ವಸ್ತುವಿನ ಚಿತ್ರಗಳು). ದಯವಿಟ್ಟು ಸಸ್ಯದ ಎಲೆಯ ಸ್ಪಷ್ಟ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.",
      structuredReport: {
        is_valid_plant_image: false,
        rejection_reason: rejectionReason,
        plant_identification: {
          common_name: "Unknown",
          scientific_name: "N/A"
        },
        diagnostic_result: {
          status: "Healthy",
          primary_diagnosis: "Invalid Image",
          pathogen_or_cause: "N/A",
          confidence_percentage: 0,
          severity: "None"
        },
        observable_symptoms: [],
        differential_diagnoses: [],
        management_plan: {
          immediate_action: "Upload a clear, well-lit image of a plant leaf, stem, or fruit.",
          biological_organic: [],
          chemical_control: [],
          preventive_cultural_practices: []
        }
      }
    };
  }

  const chlorosis = Math.max(5, Math.min(95, imageMetrics?.chlorosis ?? 38));
  const lesion = Math.max(5, Math.min(95, imageMetrics?.lesion ?? 28));

  if (sampleId) {
    const found = DISEASE_DATABASE.find(d => d.id === sampleId);
    if (found) {
      mainDisease = found;
    }
  } else {
    // Deterministic Computer Vision classification:
    // Match measured { chlorosis, lesion } against known crop disease signatures
    let bestScore = -1;
    let bestMatch = DISEASE_DATABASE[0];

    for (const d of DISEASE_DATABASE) {
      const profile = DISEASE_PROFILES[d.id] || { chlorosis: 40, lesion: 30 };
      const dist = Math.sqrt(
        Math.pow(chlorosis - profile.chlorosis, 2) * 1.1 +
        Math.pow(lesion - profile.lesion, 2) * 1.3
      );
      const score = 100 / (1 + dist * 0.05);
      if (score > bestScore) {
        bestScore = score;
        bestMatch = d;
      }
    }
    mainDisease = bestMatch;
  }

  // Calculate ranked multi-candidate possibilities deterministically
  const primaryProb = mainDisease.confidence;
  let remaining = Math.round((100 - primaryProb) * 10) / 10;

  // Compute closeness scores for all other candidates
  const candidateScores = DISEASE_DATABASE.map(d => {
    if (d.id === mainDisease.id) {
      return { disease: d, rawScore: 1000 };
    }
    const profile = DISEASE_PROFILES[d.id] || { chlorosis: 40, lesion: 30 };
    const dist = Math.sqrt(
      Math.pow(chlorosis - profile.chlorosis, 2) +
      Math.pow(lesion - profile.lesion, 2)
    );
    return { disease: d, rawScore: Math.max(1, 100 - dist * 1.5) };
  });

  const otherCandidates = candidateScores
    .filter(c => c.disease.id !== mainDisease.id)
    .sort((a, b) => b.rawScore - a.rawScore);

  const totalOtherScore = otherCandidates.reduce((sum, c) => sum + c.rawScore, 0) || 1;

  const possibilities: Array<{ disease: PlantDisease; probability: number }> = [
    { disease: mainDisease, probability: primaryProb }
  ];

  otherCandidates.forEach((c, idx) => {
    let p: number;
    if (idx === otherCandidates.length - 1) {
      p = Math.max(0.1, Math.round(remaining * 10) / 10);
    } else {
      const share = (c.rawScore / totalOtherScore) * (100 - primaryProb);
      p = Math.max(0.2, Math.round(share * 10) / 10);
      remaining = Math.max(0, Math.round((remaining - p) * 10) / 10);
    }
    possibilities.push({ disease: c.disease, probability: p });
  });

  // Re-sort and make sure probabilities are clean
  possibilities.sort((a, b) => b.probability - a.probability);

  const profile = DISEASE_PROFILES[mainDisease.id] || {
    pattern: "ConvNeXt-V2 FCMAE + GRN Multi-Scale Foliar Lesion Scan",
    patternKannada: "ConvNeXt-V2 FCMAE + GRN ಬಹು-ಹಂತದ ಎಲೆ ರೋಗ ವಿಶ್ಲೇಷಣೆ"
  };

  const sampleTelemetry = getSampleConvNeXtV2Telemetry(mainDisease.id, chlorosis, lesion);
  const patternType = imageMetrics?.patternType || sampleTelemetry.patternType || profile.pattern;
  const patternTypeKannada = imageMetrics?.patternTypeKannada || sampleTelemetry.patternTypeKannada || profile.patternKannada;
  const grnFeatureDiversity = imageMetrics?.grnFeatureDiversity ?? sampleTelemetry.grnFeatureDiversity;
  const fcmaeAnomalyScore = imageMetrics?.fcmaeAnomalyScore ?? sampleTelemetry.fcmaeAnomalyScore;
  const convnextV2Metadata = imageMetrics?.convnextV2Metadata ?? sampleTelemetry.convnextV2Metadata;

  const BOTANICAL_SPECIES_MAP: Record<string, string> = {
    "Tomato": "Solanum lycopersicum",
    "Paddy (Rice)": "Oryza sativa",
    "Ragi (Finger Millet)": "Eleusine coracana",
    "Sugarcane": "Saccharum officinarum",
    "Arecanut": "Areca catechu",
    "Cotton": "Gossypium hirsutum"
  };

  const isPest = mainDisease.id.includes("bollworm") || mainDisease.diseaseName.toLowerCase().includes("worm") || mainDisease.diseaseName.toLowerCase().includes("pest");
  const mappedSeverity: "Mild" | "Moderate" | "Severe" | "None" =
    mainDisease.severity === "Critical" || mainDisease.severity === "High"
      ? "Severe"
      : mainDisease.severity === "Medium"
      ? "Moderate"
      : "Mild";

  const structuredReport: StructuredPathologyReport = {
    is_valid_plant_image: true,
    rejection_reason: null,
    plant_identification: {
      common_name: mainDisease.cropName,
      scientific_name: BOTANICAL_SPECIES_MAP[mainDisease.cropName] || mainDisease.scientificName
    },
    diagnostic_result: {
      status: isPest ? "Pest Infested" : "Diseased",
      primary_diagnosis: mainDisease.diseaseName,
      pathogen_or_cause: mainDisease.scientificName,
      confidence_percentage: Math.round(primaryProb),
      severity: mappedSeverity
    },
    observable_symptoms: mainDisease.symptoms,
    differential_diagnoses:
      primaryProb < 85
        ? possibilities.slice(1, 3).map(p => `${p.disease.cropName} - ${p.disease.diseaseName}`)
        : [],
    management_plan: {
      immediate_action: `Isolate affected ${mainDisease.cropName} foliage, prune severely necrotic tissues, and initiate targeted phytosanitary treatment immediately.`,
      biological_organic: mainDisease.organicTreatment,
      chemical_control: mainDisease.chemicalTreatment,
      preventive_cultural_practices: mainDisease.prevention
    }
  };

  return {
    disease: mainDisease,
    detectedPlantName: mainDisease.cropName,
    detectedPlantKannada: mainDisease.cropKannadaName || mainDisease.cropName,
    detectedDiseaseName: mainDisease.diseaseName,
    detectedDiseaseKannada: mainDisease.kannadaName,
    scientificName: mainDisease.scientificName,
    simulatedConfidence: primaryProb,
    allPossibilities: possibilities,
    visionFeatures: {
      chlorosisScore: chlorosis,
      necroticLesionRatio: lesion,
      grnFeatureDiversity,
      fcmaeAnomalyScore,
      patternType,
      patternTypeKannada,
      convnextV2Metadata
    },
    isValidLeaf: true,
    structuredReport
  };
}
