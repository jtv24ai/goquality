// Common types shared across backend, web, and mobile

export enum SpecType {
  TEXT = 'Text',
  INTEGER = 'Integer',
  DECIMAL = 'Decimal',
  BOOLEAN = 'Boolean',
  DATE = 'Date',
  TEMPERATURE = 'Temperature',
  WEIGHT = 'Weight',
  PERCENT = 'Percent',
  LIST = 'List',
  SCORE = 'Score'
}

export enum ControlPoint {
  FIELD = 'Field',
  RECEIVING = 'Receiving',
  PACK_LINE = 'Pack Line',
  COLD_STORAGE = 'Cold Storage',
  SHIPPING = 'Shipping'
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Spec {
  id: string;
  name: string;
  type: SpecType;
  description?: string;
  listValues?: string[]; // For List type
  createdAt: Date;
  updatedAt: Date;
}

export interface InspectionPlan {
  id: string;
  name: string;
  commodity?: string;
  controlPoint?: ControlPoint;
  fields: InspectionPlanField[];
  createdAt: Date;
  updatedAt: Date;
}

export interface InspectionPlanField {
  id: string;
  planId: string;
  specId: string;
  spec: Spec;
  order: number;
  required: boolean;
  lookupType?: string; // If field references a lookup table
}

export interface Inspection {
  id: string;
  planId: string;
  plan: InspectionPlan;
  inspectorIds: string[];
  values: InspectionValue[];
  photos: Photo[];
  createdAt: Date;
  updatedAt: Date;
}

export interface InspectionValue {
  id: string;
  inspectionId: string;
  fieldId: string;
  field: InspectionPlanField;
  value: string | number | boolean | Date | null;
}

export interface Photo {
  id: string;
  inspectionId: string;
  url: string;
  thumbnailUrl?: string;
  createdAt: Date;
}

export interface Lookup {
  id: string;
  type: string; // 'Customer', 'Grower', 'Facility', etc.
  name: string;
  code?: string;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface DefectType {
  id: string;
  name: string;
  groupId?: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DefectGroup {
  id: string;
  name: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Label scanning types
export interface LabelScanResult {
  barcode?: string;
  extractedText?: string;
  parsedData: ParsedLabelData;
  confidence: number;
}

export interface ParsedLabelData {
  supplierGrower?: string;
  purchaseOrder?: string;
  loadNumbers?: string[];
  palletId?: string;
  lotNumber?: string;
  [key: string]: any;
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

