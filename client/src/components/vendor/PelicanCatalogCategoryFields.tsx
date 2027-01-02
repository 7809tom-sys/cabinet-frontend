import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/**
 * Category placement for an existing Pelican catalog item. Both fields are
 * required when moving: the category is also the pricing markup key, and the
 * sub-category is what the catalog filter and storefront tabs show.
 */
export function PelicanCatalogCategoryFields({
  category,
  subCategory,
  categories,
  subcategories,
  subcategoriesLoading = false,
  onCategoryChange,
  onSubCategoryChange,
}: {
  category: string;
  subCategory: string;
  categories: readonly string[];
  subcategories: readonly string[];
  subcategoriesLoading?: boolean;
  onCategoryChange: (category: string) => void;
  onSubCategoryChange: (subCategory: string) => void;
}) {
  const hasCategory = Boolean(category);
  return (
    <div className="grid gap-4 rounded-lg border bg-muted/30 p-3 sm:grid-cols-2" data-testid="pelican-edit-category-fields">
      <div className="grid gap-2">
        <Label htmlFor="pelican-edit-category">Category</Label>
        <Select value={category} onValueChange={onCategoryChange}>
          <SelectTrigger id="pelican-edit-category" aria-label="Item category" data-testid="pelican-edit-category">
            <SelectValue placeholder="Choose a category" />
          </SelectTrigger>
          <SelectContent>
            {categories.map((name) => (
              <SelectItem key={name} value={name}>{name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">Also sets the category markup used for the selling price.</p>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="pelican-edit-subcategory">Sub-category</Label>
        <Select
          value={subCategory}
          onValueChange={onSubCategoryChange}
          disabled={!hasCategory || subcategoriesLoading || subcategories.length === 0}
        >
          <SelectTrigger id="pelican-edit-subcategory" aria-label="Item sub-category" data-testid="pelican-edit-subcategory">
            <SelectValue
              placeholder={!hasCategory
                ? "Choose a category first"
                : subcategoriesLoading
                  ? "Loading sub-categories…"
                  : "Choose a sub-category"}
            />
          </SelectTrigger>
          <SelectContent>
            {subcategories.map((name) => (
              <SelectItem key={name} value={name}>{name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hasCategory && !subcategoriesLoading && subcategories.length === 0 && (
          <p className="text-xs text-muted-foreground">No sub-categories are on file for this category yet.</p>
        )}
      </div>
    </div>
  );
}
