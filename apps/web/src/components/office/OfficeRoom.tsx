import React, { useState } from "react";
import { useOfficeStore } from "../../stores/officeStore";

interface OfficeRoomProps {
  departmentId: string;
  position: [number, number, number];
  size: [number, number];
  floorColor: string;
  accentColor: string;
  children?: React.ReactNode;
}

export const OfficeRoom: React.FC<OfficeRoomProps> = ({
  departmentId,
  position,
  size,
  floorColor,
  accentColor,
  children,
}) => {
  const [hovered, setHovered] = useState(false);
  const selectedDepartmentId = useOfficeStore((s) => s.selectedDepartmentId);
  const selectDepartment = useOfficeStore((s) => s.selectDepartment);
  const isSelected = selectedDepartmentId === departmentId;

  return (
    <group position={position}>
      {/* Interactive floor slab */}
      <mesh
        position={[0, 0.02, 0]}
        receiveShadow
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = "auto";
        }}
        onClick={(e) => {
          e.stopPropagation();
          selectDepartment(departmentId, position);
        }}
      >
        <boxGeometry args={[size[0], 0.05, size[1]]} />
        <meshStandardMaterial
          color={floorColor}
          emissive={isSelected || hovered ? accentColor : "#000000"}
          emissiveIntensity={isSelected ? 0.24 : hovered ? 0.14 : 0}
          roughness={0.85}
        />
      </mesh>

      {/* Subtle room selection border trim */}
      {(isSelected || hovered) && (
        <mesh position={[0, 0.052, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[size[0] - 0.14, size[1] - 0.14]} />
          <meshBasicMaterial
            color={accentColor}
            transparent
            opacity={isSelected ? 0.16 : 0.09}
            depthWrite={false}
          />
        </mesh>
      )}

      {children}
    </group>
  );
};
