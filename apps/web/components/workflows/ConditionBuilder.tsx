"use client";

import {
  RiAddLine as Plus,
  RiDeleteBin6Line as Trash2,
} from "@remixicon/react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CONDITION_FIELD_PREFIXES,
  type AtomicConditionOperator,
  type ConditionExpression,
} from "@/lib/workflow-types";

/** Botón compacto para quitar un sub-nodo de la condición. */
function RemoveButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      className="size-7 text-text-error-primary hover:text-text-error-primary"
      onClick={onClick}
      aria-label="Quitar"
      title="Quitar"
    >
      <Trash2 className="size-4" aria-hidden />
    </Button>
  );
}

const OPERATOR_OPTIONS: { value: AtomicConditionOperator; label: string }[] = [
  { value: "EQUALS", label: "es igual a" },
  { value: "NOT_EQUALS", label: "no es igual a" },
  { value: "IN", label: "está en" },
  { value: "NOT_IN", label: "no está en" },
  { value: "GREATER_THAN", label: "mayor que" },
  { value: "GREATER_THAN_OR_EQUAL", label: "mayor o igual que" },
  { value: "LESS_THAN", label: "menor que" },
  { value: "LESS_THAN_OR_EQUAL", label: "menor o igual que" },
  { value: "EXISTS", label: "existe" },
  { value: "NOT_EXISTS", label: "no existe" },
];

/**
 * Editor visual anidado de ConditionExpression. Solo produce structured data:
 * NO permite texto libre ni JavaScript. Soporta 3 niveles típicos:
 * - atomic (field+operator+value)
 * - NOT (un sub-nodo)
 * - AND/OR (n sub-nodos)
 */
export function ConditionBuilder({
  value,
  onChange,
  onRemove,
}: {
  value: ConditionExpression;
  onChange: (next: ConditionExpression) => void;
  onRemove?: () => void;
}) {
  if ("op" in value) {
    if (value.op === "AND" || value.op === "OR") {
      return (
        <CombinatorNode
          value={value}
          onChange={onChange}
          onRemove={onRemove}
        />
      );
    }
    // value.op === "NOT"
    return (
      <NotNode
        value={value as Extract<ConditionExpression, { op: "NOT" }>}
        onChange={onChange}
        onRemove={onRemove}
      />
    );
  }
  return (
    <AtomicNode value={value} onChange={onChange} onRemove={onRemove} />
  );
}

function AtomicNode({
  value,
  onChange,
  onRemove,
}: {
  value: Extract<ConditionExpression, { field: string }>;
  onChange: (next: ConditionExpression) => void;
  onRemove?: () => void;
}) {
  const op = value.operator;
  const needsValue = op !== "EXISTS" && op !== "NOT_EXISTS";
  const isCollection = op === "IN" || op === "NOT_IN";
  const valueAsString = Array.isArray(value.value)
    ? value.value.join(",")
    : typeof value.value === "string"
      ? value.value
      : JSON.stringify(value.value ?? "");

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border-button-default bg-background-primary-default p-3 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <Chip variant="caption" color="soft">
          Condición
        </Chip>
        {onRemove && <RemoveButton onClick={onRemove} />}
      </div>
      <div className="grid grid-cols-1 gap-3">
        <Field>
          <FieldLabel>Campo</FieldLabel>
          <Input
            value={value.field}
            onChange={(e) =>
              onChange({ ...value, field: e.target.value })
            }
            placeholder="ej: request.priority"
            className="font-mono"
          />
          <FieldDescription>
            Prefijos válidos:{" "}
            {[...CONDITION_FIELD_PREFIXES].map((p) => p.replace(".", "")).join(", ")}
          </FieldDescription>
        </Field>
        <Field>
          <FieldLabel>Operador</FieldLabel>
          <Select
            value={op}
            onValueChange={(v) =>
              onChange({ ...value, operator: v as AtomicConditionOperator })
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OPERATOR_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {needsValue && (
          <Field>
            <FieldLabel>
              Valor
              {isCollection && (
                <span className="text-text-tertiary">(separa por comas)</span>
              )}
            </FieldLabel>
            <Input
              value={valueAsString}
              onChange={(e) => {
                const raw = e.target.value;
                if (isCollection) {
                  const arr = raw
                    .split(",")
                    .map((x) => x.trim())
                    .filter(Boolean);
                  onChange({ ...value, value: arr });
                } else {
                  // intento de número primero
                  const num = Number(raw);
                  onChange({
                    ...value,
                    value: raw !== "" && !isNaN(num) ? num : raw,
                  });
                }
              }}
            />
          </Field>
        )}
      </div>
    </div>
  );
}

function NotNode({
  value,
  onChange,
  onRemove,
}: {
  value: Extract<ConditionExpression, { op: "NOT" }>;
  onChange: (next: ConditionExpression) => void;
  onRemove?: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-border-button-hover bg-background-secondary-default p-3">
      <div className="flex items-center justify-between gap-2">
        <Chip variant="caption" color="yellow">
          NOT
        </Chip>
        {onRemove && <RemoveButton onClick={onRemove} />}
      </div>
      <ConditionBuilder
        value={value.condition}
        onChange={(next) => onChange({ op: "NOT", condition: next })}
      />
    </div>
  );
}

function CombinatorNode({
  value,
  onChange,
  onRemove,
}: {
  value: Extract<ConditionExpression, { op: "AND" | "OR" }>;
  onChange: (next: ConditionExpression) => void;
  onRemove?: () => void;
}) {
  const items = value.conditions;
  function addAtomic() {
    onChange({
      ...value,
      conditions: [
        ...items,
        { field: "request.type", operator: "EQUALS", value: "X" },
      ],
    });
  }
  function addCombinator(op: "AND" | "OR") {
    onChange({
      ...value,
      conditions: [
        ...items,
        {
          op,
          conditions: [
            { field: "request.type", operator: "EQUALS", value: "X" },
          ],
        },
      ],
    });
  }
  function addNot() {
    onChange({
      ...value,
      conditions: [
        ...items,
        {
          op: "NOT",
          condition: {
            field: "request.type",
            operator: "EQUALS",
            value: "X",
          },
        },
      ],
    });
  }
  function update(idx: number, next: ConditionExpression) {
    const copy = [...items];
    copy[idx] = next;
    onChange({ ...value, conditions: copy });
  }
  function remove(idx: number) {
    const copy = items.filter((_, i) => i !== idx);
    onChange({ ...value, conditions: copy });
  }
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default p-3">
      <div className="flex items-center justify-between gap-2">
        <Select
          value={value.op}
          onValueChange={(v) =>
            onChange({
              ...value,
              op: v as "AND" | "OR",
            })
          }
        >
          <SelectTrigger className="h-8 w-24">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="AND">AND</SelectItem>
            <SelectItem value="OR">OR</SelectItem>
          </SelectContent>
        </Select>
        {onRemove && <RemoveButton onClick={onRemove} />}
      </div>
      <div className="flex flex-col gap-2">
        {items.map((c, i) => (
          <ConditionBuilder
            key={i}
            value={c}
            onChange={(next) => update(i, next)}
            onRemove={() => remove(i)}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" onClick={addAtomic}>
          <Plus className="size-4" aria-hidden />
          Condición
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => addCombinator("AND")}>
          <Plus className="size-4" aria-hidden />
          AND
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => addCombinator("OR")}>
          <Plus className="size-4" aria-hidden />
          OR
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={addNot}>
          <Plus className="size-4" aria-hidden />
          NOT
        </Button>
      </div>
    </div>
  );
}
