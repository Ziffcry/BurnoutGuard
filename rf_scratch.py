"""Random Forest implementation used by the bundled CFS model."""

import numpy as np
from collections import Counter


class Node:
    """One node of a decision tree. A leaf stores `value` (class label)."""

    def __init__(self, feature=None, threshold=None,
                 left=None, right=None, value=None):
        self.feature = feature
        self.threshold = threshold
        self.left = left
        self.right = right
        self.value = value

    def is_leaf(self):
        return self.value is not None


class DecisionTree:
    """CART-style classification tree using Information Gain (entropy)."""

    def __init__(self, max_depth=10, min_samples_split=2,
                 n_features=None, max_thresholds=32):
        self.max_depth = max_depth
        self.min_samples_split = min_samples_split
        self.n_features = n_features            # features tried per split
        self.max_thresholds = max_thresholds    # cap on candidate thresholds
        self.root = None

    def fit(self, X, y):
        X = np.asarray(X)
        y = np.asarray(y).astype(int)
        # Standard Random Forest rule: sqrt(total features)
        self.n_features = self.n_features or max(1, int(np.sqrt(X.shape[1])))
        self.root = self._grow_tree(X, y, depth=0)
        return self

    def _grow_tree(self, X, y, depth):
        n_samples, n_feats = X.shape
        n_labels = len(np.unique(y))

        # Stopping conditions
        if (depth >= self.max_depth
                or n_labels == 1
                or n_samples < self.min_samples_split):
            return Node(value=self._most_common(y))

        # Random subset of features at every split (key Random Forest step)
        feat_idxs = np.random.choice(n_feats, self.n_features, replace=False)
        best_feat, best_thresh = self._best_split(X, y, feat_idxs)

        if best_feat is None:
            return Node(value=self._most_common(y))

        left_mask = X[:, best_feat] <= best_thresh
        right_mask = ~left_mask

        # Safety check: never create an empty child
        if left_mask.sum() == 0 or right_mask.sum() == 0:
            return Node(value=self._most_common(y))

        left = self._grow_tree(X[left_mask], y[left_mask], depth + 1)
        right = self._grow_tree(X[right_mask], y[right_mask], depth + 1)
        return Node(feature=best_feat, threshold=best_thresh,
                    left=left, right=right)

    def _candidate_thresholds(self, col):
        values = np.unique(col)
        if len(values) <= 1:
            return []
        mids = (values[:-1] + values[1:]) / 2        # midpoints between values
        if len(mids) > self.max_thresholds:          # exam_pressure has many values
            idx = np.linspace(0, len(mids) - 1, self.max_thresholds).astype(int)
            mids = mids[idx]
        return mids

    def _best_split(self, X, y, feat_idxs):
        best_gain = 0            # only accept splits that reduce entropy
        best_feat = None
        best_thresh = None
        for feat in feat_idxs:
            for thresh in self._candidate_thresholds(X[:, feat]):
                gain = self._information_gain(y, X[:, feat], thresh)
                if gain > best_gain:
                    best_gain, best_feat, best_thresh = gain, feat, thresh
        return best_feat, best_thresh

    def _information_gain(self, y, X_col, threshold):
        left_mask = X_col <= threshold
        right_mask = ~left_mask
        if left_mask.sum() == 0 or right_mask.sum() == 0:
            return 0
        n = len(y)
        nl, nr = left_mask.sum(), right_mask.sum()
        child_entropy = ((nl / n) * self._entropy(y[left_mask]) +
                         (nr / n) * self._entropy(y[right_mask]))
        return self._entropy(y) - child_entropy

    def _entropy(self, y):
        counts = np.bincount(y)
        probs = counts[counts > 0] / len(y)
        return -np.sum(probs * np.log2(probs))

    def _most_common(self, y):
        if len(y) == 0:
            return 0
        return Counter(y.tolist()).most_common(1)[0][0]

    def predict(self, X):
        return np.array([self._traverse(x, self.root) for x in X])

    def _traverse(self, x, node):
        if node.is_leaf():
            return node.value
        if x[node.feature] <= node.threshold:
            return self._traverse(x, node.left)
        return self._traverse(x, node.right)


class RandomForestScratch:
    """Bootstrap sampling + random feature subsets + majority voting."""

    def __init__(self, n_trees=100, max_depth=10,
                 min_samples_split=2, n_features=None, verbose=True):
        self.n_trees = n_trees
        self.max_depth = max_depth
        self.min_samples_split = min_samples_split
        self.n_features = n_features
        self.verbose = verbose
        self.trees = []
        self.n_classes_ = None

    def fit(self, X, y):
        X = np.asarray(X)
        y = np.asarray(y).astype(int)
        self.n_classes_ = int(y.max()) + 1
        self.trees = []
        for i in range(self.n_trees):
            if self.verbose and (i + 1) % 10 == 0:
                print(f"  Training tree {i + 1}/{self.n_trees}...")
            tree = DecisionTree(max_depth=self.max_depth,
                                min_samples_split=self.min_samples_split,
                                n_features=self.n_features)
            X_s, y_s = self._bootstrap(X, y)
            tree.fit(X_s, y_s)
            self.trees.append(tree)
        return self

    def _bootstrap(self, X, y):
        n = X.shape[0]
        idxs = np.random.choice(n, n, replace=True)
        return X[idxs], y[idxs]

    def predict_proba(self, X):
        """Share of trees voting for each class (each row sums to 1)."""
        X = np.asarray(X)
        votes = np.zeros((X.shape[0], self.n_classes_))
        for tree in self.trees:
            preds = tree.predict(X)
            votes[np.arange(X.shape[0]), preds] += 1
        return votes / len(self.trees)

    def predict(self, X):
        """Majority vote across all trees."""
        return np.argmax(self.predict_proba(X), axis=1)
