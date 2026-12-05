import { useState } from "react";
import "./Avatar.css";

function Avatar({ src, name = "Usuario", className = "" }) {
  const [fotoCargada, setFotoCargada] = useState("");
  const [fotoConError, setFotoConError] = useState("");

  const nombre =
    typeof name === "string" && name.trim()
      ? name.trim()
      : "Usuario";

  const iniciales = nombre
    .split(/\s+/)
    .slice(0, 2)
    .map((palabra) => palabra[0])
    .join("")
    .toUpperCase();

  const imagenVisible =
    src && fotoCargada === src && fotoConError !== src;

  return (
    <div className={`avatar-contenedor ${className}`}>
      {!imagenVisible && (
        <span className="avatar-iniciales">
          {iniciales}
        </span>
      )}

      {src && fotoConError !== src && (
        <img
          src={src}
          alt={`Foto de ${nombre}`}
          className={`avatar-imagen ${
            imagenVisible ? "avatar-visible" : ""
          }`}
          onLoad={(event) => {
            console.log("FOTO CARGADA:", nombre, {
              ancho: event.currentTarget.naturalWidth,
              alto: event.currentTarget.naturalHeight
            });

            setFotoCargada(src);
            setFotoConError("");
          }}
          onError={() => {
            console.error("ERROR AL CARGAR FOTO:", nombre, src);
            setFotoConError(src);
          }}
        />
      )}
    </div>
  );
}

export default Avatar;