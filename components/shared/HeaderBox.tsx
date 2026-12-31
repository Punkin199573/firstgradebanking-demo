import React from "react";

const HeaderBox = ({
  type,
  title,
  user,
  subtext,
  kicker = "Personal overview",
}: HeaderBoxProps & { kicker?: string }) => {
  return (
    <div className="header-box">
      <p className="text-12 font-semibold uppercase tracking-[0.16em] text-teal-700">
        {kicker}
      </p>
      <h1 className="header-box-title mt-2 text-balance">
        {title}
        {type === "greeting" && (
          <span className="text-bankGradient"> {user}</span>
        )}
      </h1>

      <p className="header-box-subtext text-pretty">{subtext}</p>
    </div>
  );
};

export default HeaderBox;
