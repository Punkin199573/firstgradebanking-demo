import ProfileForm from "@/components/shared/ProfileForm";
import { getLoggedInUser } from "@/lib/actions/user.action";
import { redirect } from "next/navigation";
import React from "react";

const Profile = async () => {
  const loggedIn = await getLoggedInUser();
  if (!loggedIn) redirect("/sign-in");

  return <ProfileForm user={loggedIn} />;
};

export default Profile;
