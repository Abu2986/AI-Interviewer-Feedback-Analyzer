import { useState } from "react";
import Layout from "@/components/Layout";
import { useListUsers, useUpdateUser, useDeleteUser } from "@workspace/api-client-react";
import { useAuth } from "@/context/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { getListUsersUrl } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { Search, Trash2, ShieldCheck, Users, UserCog } from "lucide-react";
import type { User, UserUpdateRole } from "@workspace/api-client-react";

const roleColor: Record<string, string> = {
  candidate: "bg-blue-100 text-blue-700",
  recruiter: "bg-purple-100 text-purple-700",
  admin: "bg-orange-100 text-orange-700",
};

export default function AdminUsers() {
  const { user: me } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);

  const { data: users, isLoading } = useListUsers();

  const { mutate: updateUser } = useUpdateUser({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: [getListUsersUrl()] });
        toast({ title: "User updated" });
      },
      onError: () => toast({ title: "Failed to update user", variant: "destructive" }),
    },
  });

  const { mutate: deleteUser, isPending: deleting } = useDeleteUser({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: [getListUsersUrl()] });
        setDeleteTarget(null);
        toast({ title: "User deleted" });
      },
      onError: () => toast({ title: "Failed to delete user", variant: "destructive" }),
    },
  });

  const filtered = (users ?? []).filter(
    (u) =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.role.includes(search.toLowerCase())
  );

  const roleCounts = (users ?? []).reduce<Record<string, number>>((acc, u) => {
    acc[u.role] = (acc[u.role] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <Layout title="User Management">
      <div className="space-y-5">
        <div className="grid grid-cols-3 gap-4">
          {(["candidate", "recruiter", "admin"] as const).map((role) => (
            <Card key={role}>
              <CardContent className="pt-4 pb-4 flex items-center gap-3">
                {role === "admin" ? (
                  <ShieldCheck className="w-5 h-5 text-orange-500" />
                ) : role === "recruiter" ? (
                  <UserCog className="w-5 h-5 text-purple-500" />
                ) : (
                  <Users className="w-5 h-5 text-blue-500" />
                )}
                <div>
                  <p className="text-xl font-bold">{roleCounts[role] ?? 0}</p>
                  <p className="text-xs text-muted-foreground capitalize">{role}s</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full rounded-lg" />
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((user) => (
              <Card key={user.id} className="border-border/70">
                <CardContent className="flex items-center gap-4 py-3">
                  <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center font-bold text-foreground shrink-0">
                    {user.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-sm">{user.name}</p>
                      {user.id === me?.id && (
                        <Badge variant="outline" className="text-xs">You</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      value={user.role}
                      disabled={user.id === me?.id}
                      onValueChange={(val) =>
                        updateUser({ id: user.id, data: { role: val as UserUpdateRole } })
                      }
                    >
                      <SelectTrigger className="w-32 h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="candidate">Candidate</SelectItem>
                        <SelectItem value="recruiter">Recruiter</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                      disabled={user.id === me?.id}
                      onClick={() => setDeleteTarget(user)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete user?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{deleteTarget?.name}</strong> and all their data.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              disabled={deleting}
              onClick={() => deleteTarget && deleteUser({ id: deleteTarget.id })}
            >
              {deleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}
