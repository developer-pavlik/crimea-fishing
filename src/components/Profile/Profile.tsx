import type { ReactNode } from "react";
import styles from "./Profile.module.scss";
import ProfileInfo from "@/components/ProfileInfo/ProfileInfo";
import type { PublicUserProfile, UserProfileStats } from "@/lib/users";

type ProfileProps = {
    profile: PublicUserProfile;
    stats: UserProfileStats;
    isOwnProfile: boolean;
    children?: ReactNode;
};

const Profile = ({ profile, stats, isOwnProfile, children }: ProfileProps) => {
    return (
        <div className={styles.profile}>
            <ProfileInfo
                profile={profile}
                stats={stats}
                isOwnProfile={isOwnProfile}
            />
            <div className={styles.content}>
                {children ?? "Тут выводится грид товаров."}
            </div>
        </div>
    );
};

export default Profile;
