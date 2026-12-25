import {
  FLIP_DEFAULT_REFACE_SUPPLIER_NAME,
  formatFlipRefaceMaterialOption,
  type FlipRefaceMaterial,
} from "@shared/flipPricingConfig";

export function FlipRefaceMaterialSelect({
  value,
  materials,
  supplierName = FLIP_DEFAULT_REFACE_SUPPLIER_NAME,
  onChange,
  testId = "flip-reface-material",
  id,
}: {
  value: string;
  materials: readonly FlipRefaceMaterial[];
  supplierName?: string;
  onChange: (materialId: string) => void;
  testId?: string;
  id?: string;
}) {
  const selectId = id ?? testId;
  return (
    <label className="block text-sm font-semibold" htmlFor={selectId}>
      Door Material / Finish — {supplierName}
      <select
        id={selectId}
        className="mt-2 h-10 w-full rounded-md border border-input bg-background px-3 text-sm font-medium shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        value={value}
        data-testid={testId}
        onChange={(event) => onChange(event.target.value)}
      >
        {materials.map((material) => (
          <option key={material.id} value={material.id}>
            {formatFlipRefaceMaterialOption(material)}
          </option>
        ))}
      </select>
    </label>
  );
}
