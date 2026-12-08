import React, { useState } from "react";
import { useOfficeStore } from "../../stores/officeStore";
import { usePBRTextures } from "./pbrTextures";

interface OfficeRoomProps {
  departmentId: string;
  position: [number, number, number];
  size: [number, number];
  floorColor: string;
  accentColor: string;
  textureFolder?: string;
  textureRepeat?: [number, number];
  hasColorTexture?: boolean;
  children?: React.ReactNode;
}

export const OfficeRoom: React.FC<OfficeRoomProps> = ({
  departmentId,
  position,
  size,
  floorColor,
  accentColor,
  textureFolder = "stone-tiles",
  textureRepeat = [2, 2],
  hasColorTexture = true,
  children,
}) => {
  const [hovered, setHovered] = useState(false);
  const selectedDepartmentId = useOfficeStore((s) => s.selectedDepartmentId);
  const selectDepartment = useOfficeStore((s) => s.selectDepartment);
  const isSelected = selectedDepartmentId === departmentId;

  const floorMaps = usePBRTextures(textureFolder, textureRepeat, {
    hasColor: hasColorTexture,
  });

  return (
    <group position={position}>
      {/* Interactive PBR textured floor slab */}
      <mesh
        position={[0, 0.025, 0]}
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
        <boxGeometry args={[size[0], 0.055, size[1]]} />
        <meshStandardMaterial
          color={floorColor}
          emissive={isSelected || hovered ? accentColor : "#000000"}
          emissiveIntensity={isSelected ? 0.22 : hovered ? 0.12 : 0}
          roughness={0.58}
          metalness={0.06}
          {...floorMaps}
        />
      </mesh>

      {/* Architectural room focus perimeter trim */}
      {(isSelected || hovered) && (
        <mesh position={[0, 0.058, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[size[0] - 0.14, size[1] - 0.14]} />
          <meshBasicMaterial
            color={accentColor}
            transparent
            opacity={isSelected ? 0.15 : 0.08}
            depthWrite={false}
          />
        </mesh>
      )}

      {children}
    </group>
  );
};
