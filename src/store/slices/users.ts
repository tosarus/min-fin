import { Action } from 'redux';
import { call, race, take } from 'redux-saga/effects';
import { createSliceSaga, SagaType } from 'redux-toolkit-saga';
import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { UserInfo, WorldUpdate } from '../../types';
import { UsersClient } from '../clients';
import { callApi, callSave } from '../sagaCallers';
import { applyWorldUpdate, loadWorld } from './actions';
import { callRemoval } from './bank';

const {
  name,
  actions: { inviteUserDone, loadUserListDone },
  reducer: usersReducer,
} = createSlice({
  name: 'users',
  initialState: [] as UserInfo[],
  reducers: {
    inviteUserDone(state, { payload: user }: PayloadAction<UserInfo>) {
      state.push(user);
    },
    loadUserListDone(state, { payload: userList }: PayloadAction<UserInfo[]>) {
      return userList;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(applyWorldUpdate.type, (state, { payload: { profile, userList } }: PayloadAction<WorldUpdate>) => {
      if (userList) {
        return userList;
      }
      if (profile) {
        const index = state.findIndex((u) => u.email === profile.email);
        if (index > -1) {
          state.splice(index, 1, profile);
        }
      }
    });
  },
});

const isSaved = ({ type }: Action) => type === applyWorldUpdate.type || type.endsWith('Done');

/** Loads everything, unless something is saved meanwhile. The answer may be older than that and would hide it. */
function* fetchWorld() {
  const { world } = yield race({ world: call(() => new UsersClient().authenticate()), saved: take(isSaved) });
  return world;
}

const { saga, actions } = createSliceSaga({
  name,
  caseSagas: {
    *inviteUser({ payload: email }: PayloadAction<string>) {
      yield callSave(inviteUserDone, 'Inviting user', () => new UsersClient().invite(email));
    },
    loadUserList: {
      sagaType: SagaType.TakeLatest,
      *fn() {
        yield callApi(loadUserListDone, 'Loading user list', () => new UsersClient().list());
      },
    },
    reloadWorld: {
      sagaType: SagaType.TakeLatest,
      *fn() {
        yield callApi(loadWorld, 'Refreshing shared workbook', fetchWorld);
      },
    },
    *removeUser({ payload: { email, anyway }, type }: PayloadAction<{ email: string; anyway?: boolean }>) {
      const retry = { type, payload: { email, anyway: true } } as Action;
      yield callRemoval(loadWorld, 'Removing user', () => new UsersClient().remove(email, anyway), retry);
    },
    *updateUser({ payload: user }: PayloadAction<Partial<UserInfo>>) {
      // another workbook comes with all its data
      yield callSave(user.active_workbook ? loadWorld : applyWorldUpdate, 'Updating user', () =>
        new UsersClient().update(user)
      );
    },
  },
  sagaType: SagaType.TakeEvery,
});

const { reducer: profileReducer } = createSlice({
  name: 'profile',
  initialState: null as UserInfo | null,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(loadUserListDone.type as string, (state, { payload: userList }: PayloadAction<UserInfo[]>) => {
      const profile = userList.find((user) => user.email === state?.email);
      return profile ? { ...profile } : state;
    });
    builder.addCase(applyWorldUpdate.type, (state, { payload: { profile } }: PayloadAction<WorldUpdate>) => {
      if (profile && (!state || state.email === profile.email)) {
        return { ...profile };
      }
    });
  },
});

const reducer = {
  userList: usersReducer,
  profile: profileReducer,
};

function selectors<Store extends { userList: UserInfo[]; profile: UserInfo | null }>() {
  return {
    userList: (store: Store) => store.userList,
    profile: (store: Store) => store.profile,
  };
}

export default {
  actions: { ...actions, updateProfile: actions.updateUser },
  reducer,
  saga,
  selectors,
};
